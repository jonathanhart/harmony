// dropmix-board: the macOS hardware layer for Harmony.
//
// Owns the two things that need native APIs — the BLE link to the DropMix board (CoreBluetooth)
// and a virtual MIDI source and destination named "DropMix" (CoreMIDI) — and nothing else. All protocol
// interpretation lives in the TypeScript bridge (src/).
//
// stdout: one JSON event per line
//   {"ev":"status","state":"scanning|connecting|connected|disconnected"}
//   {"ev":"info","key":"firmware|battery|name","value":"..."}
//   {"ev":"frame","op":163,"payload":"0101..."}      reassembled DATA_TX response
//   {"ev":"button","code":1}                          BTN_STS (01 = big button, 02 = motion)
//   {"ev":"midi","bytes":[248]}                       MIDI from Live on the "DropMix" destination
//   {"ev":"log","msg":"..."}
// stdin: one JSON command per line
//   {"cmd":"midi","bytes":[144,36,127]}
//   {"cmd":"leds","bytes":[...20]}                    IMD_LED (0006)
//   {"cmd":"brightness","bytes":[...20]}              LED_BRT_SEQ (0007)
import CoreBluetooth
import CoreMIDI
import Foundation

func uuid(_ n: Int) -> CBUUID { CBUUID(string: String(format: "%04x", n) + "cfd4-2730-4bb8-b160-502596e4c2fe") }
let SERVICE = uuid(0x0001), REQ_OP = uuid(0x0002), DATA_TX = uuid(0x0003), OP_STS = uuid(0x0004)
let BTN_STS = uuid(0x0005), IMD_LED = uuid(0x0006), LED_BRT_SEQ = uuid(0x0007), LED_TIME = uuid(0x0008)
let FIRMWARE = CBUUID(string: "2A26"), BATTERY = CBUUID(string: "2A19")
// The app enables indications in this order; keep it.
let SUBSCRIBE_ORDER = [DATA_TX, BTN_STS, OP_STS]
// The original app polled every 0.53 s. We poll back to back: the next request goes out the
// moment the last reply lands, so a card is seen one Bluetooth round trip after it's placed.
// HARMONY_POLL_MS adds a gap between polls if the board ever needs breathing room.
let POLL_GAP = (Double(ProcessInfo.processInfo.environment["HARMONY_POLL_MS"] ?? "") ?? 0) / 1000
let POLL_WATCHDOG = 0.25   // restarts polling if it stalls (not yet started, or a reply lost)
let POLL_STALE = 1.0       // a reply this late is treated as lost
// A3 poll request. Byte 1 is the read size (top 3 bits; OpenMix: Tiny 4, Small 5, Medium 6, Large 7)
// and the slot mask (low 5 bits, 1F = all). We used to send 1F: read size 0, which isn't defined,
// and the board then took ~190 ms per card on it (840 ms for four cards). With Tiny it reads all five
// slots in ~180 ms however many cards are down (measured 2026-12-17), so every poll reads every slot.
// Tiny suits stacks under 4 and fewer than 10 cards; Harmony plays one card per slot.
let POLL_REQUEST = Data([0xA3, (4 << 5) | 0x1F, 0, 0, 0, 0, 0, 0])
let OP_POLL: UInt8 = 0xA3
let NOT_READ: UInt8 = 0xFF
let CONTINUE = Data([0x60, 0x00])

func emit(_ obj: [String: Any]) {
    guard let d = try? JSONSerialization.data(withJSONObject: obj), let s = String(data: d, encoding: .utf8) else { return }
    print(s); fflush(stdout)
}
func hex(_ d: Data) -> String { d.map { String(format: "%02x", $0) }.joined() }

final class Midi {
    private var client = MIDIClientRef()
    private var source = MIDIEndpointRef()
    private var destination = MIDIEndpointRef()

    init(name: String) {
        MIDIClientCreateWithBlock("Harmony" as CFString, &client, nil)
        MIDISourceCreate(client, name as CFString, &source)
        // What Live sends back (clock, clip states) is forwarded to the bridge untouched.
        MIDIDestinationCreateWithBlock(client, name as CFString, &destination) { list, _ in
            var bytes: [UInt8] = []
            var packet = list.pointee.packet
            for _ in 0..<list.pointee.numPackets {
                bytes += withUnsafeBytes(of: packet.data) { Array($0.prefix(Int(packet.length))) }
                packet = MIDIPacketNext(&packet).pointee
            }
            if !bytes.isEmpty { DispatchQueue.main.async { emit(["ev": "midi", "bytes": bytes.map(Int.init)]) } }
        }
    }

    func send(_ bytes: [UInt8]) {
        var list = MIDIPacketList()
        withUnsafeMutablePointer(to: &list) { p in
            let packet = MIDIPacketListInit(p)
            _ = MIDIPacketListAdd(p, MemoryLayout<MIDIPacketList>.size, packet, 0, bytes.count, bytes)
            MIDIReceived(source, p)
        }
    }
}

final class Board: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    private var central: CBCentralManager!
    private var board: CBPeripheral?
    private var chars: [CBUUID: CBCharacteristic] = [:]
    private var subscribed = 0
    private var pollTimer: Timer?
    private var awaitingReply = false
    private var pollSentAt: CFAbsoluteTime = 0
    private var pollStats = (count: 0, totalMs: 0.0, maxMs: 0.0)
    private var fragment = Data()
    private var fragmentOp: UInt8 = 0
    private var lastPoll = [UInt8](repeating: 0, count: 15)   // 5 counts, then 5 big-endian keys

    /** The reply with any slot the board reports as not read (count FF) filled in from the last reading. */
    private func mergePoll(_ reply: Data) -> Data {
        let b = [UInt8](reply)
        guard b.count >= 15 else { return reply }
        for i in 0..<5 where b[i] != NOT_READ {
            lastPoll[i] = b[i]
            lastPoll[5 + i * 2] = b[5 + i * 2]
            lastPoll[6 + i * 2] = b[6 + i * 2]
        }
        return Data(lastPoll) + (b.count > 15 ? Data(b[15...]) : Data())
    }

    override init() { super.init(); central = CBCentralManager(delegate: self, queue: nil) }

    // MARK: scanning / connection

    func centralManagerDidUpdateState(_ c: CBCentralManager) {
        if c.state == .poweredOn { scan() } else { emit(["ev": "log", "msg": "bluetooth state \(c.state.rawValue)"]) }
    }

    private func scan() {
        emit(["ev": "status", "state": "scanning"])
        // The name arrives in the scan response, so duplicates must be allowed to see it.
        central.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: true])
    }

    func centralManager(_ c: CBCentralManager, didDiscover p: CBPeripheral, advertisementData ad: [String: Any], rssi: NSNumber) {
        guard board == nil else { return }
        let name = p.name ?? (ad[CBAdvertisementDataLocalNameKey] as? String) ?? ""
        guard name.hasPrefix("DropMix") else { return }   // "Dropmix OTA" (bootloader) deliberately excluded
        c.stopScan()
        board = p
        p.delegate = self
        emit(["ev": "info", "key": "name", "value": name])
        emit(["ev": "status", "state": "connecting"])
        c.connect(p, options: nil)
    }

    func centralManager(_ c: CBCentralManager, didConnect p: CBPeripheral) { p.discoverServices([SERVICE, CBUUID(string: "180A"), CBUUID(string: "180F")]) }
    func centralManager(_ c: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) { reset("connect failed: \(String(describing: error))") }
    func centralManager(_ c: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) { reset("disconnected: \(String(describing: error))") }

    // Hang up politely so the board isn't stranded mid-session, then exit. An abrupt process
    // death left the board red and not advertising until it was power-cycled.
    private var quitting = false
    func shutdown() {
        guard !quitting else { return }
        quitting = true
        pollTimer?.invalidate(); pollTimer = nil
        central.stopScan()
        guard let p = board else { exit(0) }
        emit(["ev": "log", "msg": "disconnecting"])
        central.cancelPeripheralConnection(p)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { exit(0) }   // don't wait forever
    }

    private func reset(_ why: String) {
        if quitting { exit(0) }
        emit(["ev": "log", "msg": why])
        emit(["ev": "status", "state": "disconnected"])
        pollTimer?.invalidate(); pollTimer = nil
        board = nil; chars = [:]; inFlight = []; pending = [:]; subscribed = 0; awaitingReply = false; fragment = Data()
        lastPoll = [UInt8](repeating: 0, count: 15)
        scan()
    }

    // MARK: discovery / subscription

    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        for s in p.services ?? [] { p.discoverCharacteristics(nil, for: s) }
    }

    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor s: CBService, error: Error?) {
        for ch in s.characteristics ?? [] {
            chars[ch.uuid] = ch
            if ch.uuid == FIRMWARE || ch.uuid == BATTERY { p.readValue(for: ch) }
        }
        if s.uuid == SERVICE { subscribeNext() }
    }

    private func subscribeNext() {
        guard let p = board else { return }
        if subscribed < SUBSCRIBE_ORDER.count, let ch = chars[SUBSCRIBE_ORDER[subscribed]] { p.setNotifyValue(true, for: ch); return }
        if let t = chars[LED_TIME] { p.writeValue(Data([0x14]), for: t, type: .withResponse) }
        emit(["ev": "status", "state": "connected"])
        pollTimer = Timer.scheduledTimer(withTimeInterval: POLL_WATCHDOG, repeats: true) { [weak self] _ in self?.watchdog() }
        poll()
    }

    func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor ch: CBCharacteristic, error: Error?) {
        if let e = error { emit(["ev": "log", "msg": "subscribe \(ch.uuid) failed: \(e)"]) }
        subscribed += 1
        subscribeNext()
    }

    // MARK: polling / responses

    private func poll() {
        // One request in flight at a time; a fragmented reply finishes before the next poll.
        guard !awaitingReply, !quitting, let p = board, let req = chars[REQ_OP] else { return }
        awaitingReply = true
        pollSentAt = CFAbsoluteTimeGetCurrent()
        p.writeValue(POLL_REQUEST, for: req, type: .withResponse)
    }

    private func pollAnswered() {
        let ms = (CFAbsoluteTimeGetCurrent() - pollSentAt) * 1000
        pollStats.count += 1; pollStats.totalMs += ms; pollStats.maxMs = max(pollStats.maxMs, ms)
        if POLL_GAP > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + POLL_GAP) { [weak self] in self?.poll() } }
        else { DispatchQueue.main.async { [weak self] in self?.poll() } }
    }

    private func watchdog() {
        if awaitingReply {
            guard CFAbsoluteTimeGetCurrent() - pollSentAt > POLL_STALE else { return }
            emit(["ev": "log", "msg": "poll reply lost, polling again"])
            awaitingReply = false; fragment = Data(); fragmentOp = 0
        }
        poll()
    }

    func peripheral(_ p: CBPeripheral, didWriteValueFor ch: CBCharacteristic, error: Error?) {
        if let e = error {
            emit(["ev": "log", "msg": "write \(ch.uuid) failed: \(e)"])
            if ch.uuid == IMD_LED { ledStats.failed += 1 }
            if ch.uuid == REQ_OP { awaitingReply = false }   // the watchdog polls again
        }
        wrote(ch.uuid)
    }

    func peripheral(_ p: CBPeripheral, didUpdateValueFor ch: CBCharacteristic, error: Error?) {
        guard error == nil, let v = ch.value else { return }
        switch ch.uuid {
        case DATA_TX: onDataTx(v)
        case BTN_STS: if let code = v.first { emit(["ev": "button", "code": Int(code)]) }
        case FIRMWARE: emit(["ev": "info", "key": "firmware", "value": String(data: v, encoding: .utf8) ?? hex(v)])
        case BATTERY: if let b = v.first { emit(["ev": "info", "key": "battery", "value": String(b)]) }
        default: break
        }
    }

    // byte[1] bit7 = more fragments, bits0..5 = length (fragment is len+2 bytes);
    // byte[2] = opcode in the first fragment only.
    private func onDataTx(_ raw: Data) {
        let b = [UInt8](raw)
        guard b.count >= 3 else { return }
        let more = b[1] & 0x80 != 0
        let end = min(Int(b[1] & 0x3F) + 2, b.count)
        if fragment.isEmpty && fragmentOp == 0 {
            fragmentOp = b[2]
            if end > 3 { fragment.append(contentsOf: b[3..<end]) }
        } else if end > 2 {
            fragment.append(contentsOf: b[2..<end])
        }
        if more, let p = board, let op = chars[OP_STS] { p.writeValue(CONTINUE, for: op, type: .withResponse); return }
        let payload = fragmentOp == OP_POLL ? mergePoll(fragment) : fragment
        emit(["ev": "frame", "op": Int(fragmentOp), "payload": hex(payload)])
        fragment = Data(); fragmentOp = 0; awaitingReply = false
        pollAnswered()
    }

    // MARK: commands

    // The pulse rewrites the LEDs many times a second. Keep one write per characteristic in
    // flight and replace whatever is waiting, so the lights never lag behind a growing queue.
    private var inFlight = Set<CBUUID>()
    private var pending: [CBUUID: Data] = [:]
    private var ledStats = (sent: 0, acked: 0, replaced: 0, failed: 0)
    func reportStats(every seconds: Double) {
        guard board != nil else { return }
        if pollStats.count > 0 {
            let avg = pollStats.totalMs / Double(pollStats.count)
            emit(["ev": "log", "msg": String(format: "polls %.0f/s, round trip avg %.1f ms max %.1f ms", Double(pollStats.count) / seconds, avg, pollStats.maxMs)])
        }
        pollStats = (0, 0, 0)
        guard ledStats.sent > 0 || ledStats.replaced > 0 else { return }
        emit(["ev": "log", "msg": "leds sent \(ledStats.sent) acked \(ledStats.acked) replaced \(ledStats.replaced) failed \(ledStats.failed) waiting \(inFlight.contains(IMD_LED))"])
        ledStats = (0, 0, 0, 0)
    }

    func write(_ uuid: CBUUID, _ bytes: [UInt8]) {
        guard let p = board, let ch = chars[uuid] else { return }
        if inFlight.contains(uuid) { pending[uuid] = Data(bytes); if uuid == IMD_LED { ledStats.replaced += 1 }; return }
        inFlight.insert(uuid)
        if uuid == IMD_LED { ledStats.sent += 1 }
        p.writeValue(Data(bytes), for: ch, type: .withResponse)
    }

    private func wrote(_ uuid: CBUUID) {
        if uuid == IMD_LED { ledStats.acked += 1 }
        inFlight.remove(uuid)
        if let next = pending.removeValue(forKey: uuid) { write(uuid, [UInt8](next)) }
    }
}

let midi = Midi(name: "DropMix")
let board = Board()

var stdinBuffer = Data()
FileHandle.standardInput.readabilityHandler = { h in
    let chunk = h.availableData
    if chunk.isEmpty {   // bridge went away
        h.readabilityHandler = nil
        DispatchQueue.main.async { board.shutdown() }
        return
    }
    DispatchQueue.main.async {
        stdinBuffer.append(chunk)
        while let nl = stdinBuffer.firstIndex(of: 0x0A) {
            let line = stdinBuffer[stdinBuffer.startIndex..<nl]
            stdinBuffer = Data(stdinBuffer[(nl + 1)...])
            guard let obj = try? JSONSerialization.jsonObject(with: line) as? [String: Any],
                  let cmd = obj["cmd"] as? String,
                  let bytes = (obj["bytes"] as? [Int])?.map({ UInt8(truncatingIfNeeded: $0) }) else { continue }
            switch cmd {
            case "midi": midi.send(bytes)
            case "leds": board.write(IMD_LED, bytes)
            case "brightness": board.write(LED_BRT_SEQ, bytes)
            default: emit(["ev": "log", "msg": "unknown command \(cmd)"])
            }
        }
    }
}

// Ctrl+C reaches us too (same process group), as do kill and a closed terminal window.
var signalSources: [DispatchSourceSignal] = []
for sig in [SIGINT, SIGTERM, SIGHUP] {
    signal(sig, SIG_IGN)
    let src = DispatchSource.makeSignalSource(signal: sig, queue: .main)
    src.setEventHandler { board.shutdown() }
    src.resume()
    signalSources.append(src)
}

// TODO: temporary diagnostics for the pulse and poll rate; remove once confirmed on hardware.
let statsTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { _ in board.reportStats(every: 2) }

RunLoop.main.run()
