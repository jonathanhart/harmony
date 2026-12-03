// dropmix-board: the macOS hardware layer for Harmony.
//
// Owns the two things that need native APIs — the BLE link to the DropMix board (CoreBluetooth)
// and a virtual MIDI source named "DropMix" (CoreMIDI) — and nothing else. All protocol
// interpretation lives in the TypeScript bridge (src/).
//
// stdout: one JSON event per line
//   {"ev":"status","state":"scanning|connecting|connected|disconnected"}
//   {"ev":"info","key":"firmware|battery|name","value":"..."}
//   {"ev":"frame","op":163,"payload":"0101..."}      reassembled DATA_TX response
//   {"ev":"button","code":1}                          BTN_STS (01 = big button, 02 = motion)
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
let POLL_INTERVAL = 0.53   // the original app's cadence
let POLL_REQUEST = Data([0xA3, 0x1F, 0, 0, 0, 0, 0, 0])   // A3, Tiny read size, all 5 slots
let CONTINUE = Data([0x60, 0x00])

func emit(_ obj: [String: Any]) {
    guard let d = try? JSONSerialization.data(withJSONObject: obj), let s = String(data: d, encoding: .utf8) else { return }
    print(s); fflush(stdout)
}
func hex(_ d: Data) -> String { d.map { String(format: "%02x", $0) }.joined() }

final class Midi {
    private var client = MIDIClientRef()
    private var source = MIDIEndpointRef()

    init(name: String) {
        MIDIClientCreateWithBlock("Harmony" as CFString, &client, nil)
        MIDISourceCreate(client, name as CFString, &source)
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
    private var fragment = Data()
    private var fragmentOp: UInt8 = 0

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

    private func reset(_ why: String) {
        emit(["ev": "log", "msg": why])
        emit(["ev": "status", "state": "disconnected"])
        pollTimer?.invalidate(); pollTimer = nil
        board = nil; chars = [:]; subscribed = 0; awaitingReply = false; fragment = Data()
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
        pollTimer = Timer.scheduledTimer(withTimeInterval: POLL_INTERVAL, repeats: true) { [weak self] _ in self?.poll() }
    }

    func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor ch: CBCharacteristic, error: Error?) {
        if let e = error { emit(["ev": "log", "msg": "subscribe \(ch.uuid) failed: \(e)"]) }
        subscribed += 1
        subscribeNext()
    }

    // MARK: polling / responses

    private func poll() {
        // One request in flight at a time; a fragmented reply finishes before the next poll.
        guard !awaitingReply, let p = board, let req = chars[REQ_OP] else { return }
        awaitingReply = true
        p.writeValue(POLL_REQUEST, for: req, type: .withResponse)
    }

    func peripheral(_ p: CBPeripheral, didWriteValueFor ch: CBCharacteristic, error: Error?) {
        if let e = error {
            emit(["ev": "log", "msg": "write \(ch.uuid) failed: \(e)"])
            if ch.uuid == REQ_OP { awaitingReply = false }
        }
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
        emit(["ev": "frame", "op": Int(fragmentOp), "payload": hex(fragment)])
        fragment = Data(); fragmentOp = 0; awaitingReply = false
    }

    // MARK: commands

    func write(_ uuid: CBUUID, _ bytes: [UInt8]) {
        guard let p = board, let ch = chars[uuid] else { return }
        p.writeValue(Data(bytes), for: ch, type: .withResponse)
    }
}

let midi = Midi(name: "DropMix")
let board = Board()

var stdinBuffer = Data()
FileHandle.standardInput.readabilityHandler = { h in
    let chunk = h.availableData
    if chunk.isEmpty { exit(0) }   // bridge went away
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

RunLoop.main.run()
