# Harmony control surface for Ableton Live 10 (Python 2.7).
#
# Listens on the "DropMix" MIDI port written by the Harmony bridge (src/bridge.ts):
#   ch 2+s note N   on   -> card number N is in slot s (sent just before the slot's gate note)
#   ch 1 note 36+s  on   -> card placed in slot s: launch row N of track s (global launch quantization,
#                           with a few ms of grace for the board's read time; see GRACE_MS)
#   ch 1 note 36+s  off  -> card lifted from slot s: stop track s at the end of the bar
#   ch 1 note 60    on   -> big button: toggle transport
#   ch 1 note 62    on   -> Live-side mapping mode on (velocity >= 64) or off; the bridge keeps it off
#   ch 7 note r     on   -> the card about to land on board slot v // 16 is mapped to location
#                           (slot v % 16, row r + 1), e.g. "E5". The bridge owns the deck
#                           (mappings.json) and sends this just before the slot's gate note.
# A track whose name starts with a slot number ("5 Acid", "5 Keys") belongs to that board slot,
# and a slot can own several tracks; their clips are one list, read down the rows. A set without
# numbered names maps slot s to track s. Labels are the slot's letter plus the row from 1, so
# "E3" is slot 5, row 3, on whichever of slot 5's tracks holds it.
#
# Two modes:
#   live     a card with a mapping plays its mapped clip, on its mapped track, whichever slot it
#            lands in. A card without one falls back to CLIP_CHOICE below.
#   mapping  drop a card and it is mapped to the highlighted clip slot, empty or not (a clip
#            there plays, so you hear it). Mapping mode starts on A1 and moves the highlight to
#            the next label after every card (A1, A2 ... E12), so a deck sorted by label maps by
#            dropping cards in order. Click any slot to jump there; dropping a card again remaps it.
#            Mappings are stored in the Live set itself (save the set to keep them), and every
#            change is also written to MAPPINGS_FILE. A set that opens with no mappings of its
#            own picks them up from that file, so a lost or rebuilt set keeps your deck.
#
# Without a mapping, which clip a placed card plays depends on CLIP_CHOICE:
#   "advance"  each new card on a slot plays that track's next clip, wrapping back to the first
#              after the last (the default: any card works, and lifting and placing steps on)
#   "card"     card N plays row N on whichever slot it lands in, wrapping round the track's clips
# A set with one clip per track plays that clip either way.
#
# A loop set's in-key tracks each run Scale (C minor) into Pitch. Harmony keeps every Pitch knob
# on the same value, so turning any one changes the key of the whole set, and shows the key in
# Live's status bar. MIDI tracks named in PRESETS that have no instrument yet get one loaded from
# Live's browser, one track every couple of seconds.
#
# Sends back on its Output port (also "DropMix"): ch 16 CC 20+s = slot s clip state
# (0 stopped, 1 queued, 2 playing). Turn on Sync for that output too: the bridge pulses the
# board's lights to Live's MIDI clock.
#
# Installed by live/install-remote-script.sh into ~/Music/Ableton/User Library/Remote Scripts/.
# Select it in Live: Preferences > Link MIDI > Control Surface "Harmony", Input and Output "DropMix".
from __future__ import absolute_import

import json
import os
import re

import Live
from _Framework.ControlSurface import ControlSurface

SLOTS = 5
GATE_BASE = 36
BUTTON_NOTE = 60
MODE_NOTE = 62
LOCATION_CHANNEL = 6
MAPPINGS_KEY = "harmony_card_mappings"  # Song.set_data key: {"card": [track, scene]}
MAPPINGS_FILE = os.path.join(os.path.expanduser("~"), "Music", "Ableton", "User Library", "Harmony Mappings.json")


NOTE_ON, NOTE_OFF = 0x90, 0x80

# Clip state back to the bridge (src/pulse.ts): ch 16 CC 20+s.
CC = 0xB0
STATE_CHANNEL = 15
STATE_CC_BASE = 20
STOPPED, QUEUED, PLAYING = 0, 1, 2
MAPPED_CC = 40  # ch 16 CC 40..43: slot, row, card low 7 bits, card high bits. Confirms a mapping.
STATE_REFRESH_TICKS = 20

CLIP_CHOICE = "advance"

# The rules of the game (docs/JAM.md): everything moves on the bar. A card dropped plays from the
# next bar line; a card lifted plays to the end of its bar; a swap queues for the next bar.
# The one exception is the board's own read time: a card that touched down before the bar line but
# was read just after it (~180 ms per read) still counts for that bar, and starts at once, partway
# into the loop, exactly where it would be had it launched on the line, so it's in phase.
# 2026-12-17: half a bar of grace felt "messy, too responsive"; the bar is the rule, latency the only
# excuse. LEAD_MS is how long Live takes to start a clip fired from here; the "grace" log lines
# measure it (aim for err ~0).
# 2026-12-20: "when i throw down a card it kicks right off. we need a 4 kick patience." A grace start
# jumps in mid-bar, skips the downbeat and measured 25 ms early. So no grace: every card waits for the
# next bar line and comes in on the one. Raise this again only if he asks for the late-catch back.
GRACE_MS = 0.0  # was 200: one board read and a little
LEAD_MS = 1.5  # measured: 10 ms put grace starts 8.5 ms early

# The in-key lines are written in C minor, so Pitch's value names the key.
KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

# Track name (after its number) -> where its instrument lives in Live's browser.
# Must match the slot names in src/tools/make-loop-set.ts. All Simpler-based, so they play in
# every Live edition.
PRESETS = {
    "Kicks": ("drums", ["909 Core Kit"]),
    "Hats": ("drums", ["909 Core Kit"]),
    "Percussion": ("drums", ["Percussion Core Kit"]),
    "Bass": ("instruments", ["Simpler", "Bass", "Sub808Bass"]),
    "Sub": ("instruments", ["Simpler", "Bass", "Sub808Bass"]),
    "Acid": ("instruments", ["Simpler", "Bass", "MINI 1OSC"]),  # a raw oscillator; the filter below talks
    "Keys": ("instruments", ["Simpler", "Synth Misc", "Analog Stab"]),
    "Loops": ("instruments", ["Simpler", "Synth Misc", "Analog Stab"]),
    "Lead": ("instruments", ["Simpler", "Synth Lead", "Soover"]),
    "Wildcard": ("instruments", ["Drum Rack"]),  # empty; PAD_SAMPLES fills it
}
# Racks Harmony builds itself: one Core Library sample per pad, from note 36 up, loaded through the
# browser (under Samples/Drums, or Samples itself for NOT_DRUMS) like a drag onto the pad. Must match
# WILDCARD_SAMPLES in src/tools/drums.ts.
PAD_SAMPLES = {
    "Wildcard": [
        ["Ambient & Evolving", "Ambient Swells.wav"], ["Ambient & Evolving", "Dark Bells.aif"],
        ["Ambient & Evolving", "Eko.wav"], ["Ambient & Evolving", "Futuristich.aif"],
        ["Ambient & Evolving", "First One.aif"], ["Ambient & Evolving", "Hi Ho.aif"],
        ["Chords & Stabs", "Keys Birds.wav"], ["Chords & Stabs", "Strings Bendy.wav"],
        ["Texture", "FX Radio Station Search.wav"], ["Texture", "Rising Klic.aif"],
        ["Synth", "Reverberant Modular.wav"], ["Synth", "Velo-Rezzo Plucks.wav"],
    ],
}
# Pad samples that live beside Samples/Drums rather than in it.
NOT_DRUMS = ("Chords & Stabs", "Ambient & Evolving", "Texture", "Synth")
PAD_BASE = 36
# Audio effects loaded after a track's instrument, with parameter settings as fractions of each
# knob's range. Drum Buss makes slot A's kick hit the floor: drive, transients and low-end boom.
EFFECTS = {
    # Kept as it was: "too aggro" (2026-12-17) turned out to be the master clipping, and A4 through this
    # exact chain is the favourite. Tighten with PAD_SETTINGS, not here.
    "Kicks": [("audio_effects", ["Drum Buss"], "DrumBuss",
               {"Drive": 0.35, "Crunch": 0.25, "Transients": 0.75, "Boom Amt": 0.45, "Compressor On": 1.0})],
    # Acid: sexy and low. High resonance on a low cutoff, so it sings down in the floor; the
    # envelope follower nudges it open on each note and closes fast (bubbly), accents a little more;
    # a gentle synced sweep; light grit.
    "Acid": [("audio_effects", ["Auto Filter"], "AutoFilter",
              {"Frequency": ("~", 110), "Resonance": ("~", 70), "Env. Modulation": ("~", 35),
               "Env. Attack": 0.02, "Env. Release": ("~", 180), "LFO Amount": 0.1, "LFO Sync": 1.0}),
             ("audio_effects", ["Saturator"], "Saturator", {"Drive": ("~", 3)})],
    # Bass: the sub lines sit around 41-55 Hz, below what headphones and laptop speakers play, so
    # on most systems slot D sounded like nothing. Clipping it adds harmonics an octave and more up
    # (82-165 Hz) that any speaker plays, while the sub underneath still shakes a club system.
    "Bass": [("audio_effects", ["Saturator"], "Saturator", {"Drive": ("~", 12), "Output": ("~", -6)})],
}
# Instrument settings after loading. A number is a fraction of the knob's range; ("=", v) sets the raw
# value; ("~", n) turns the knob until Live displays n in the knob's own units (ms, dB, Hz, %).
# The acid synth glides only between overlapping (slid) notes: Glide Mode 2 is "Glide".
INSTRUMENT_SETTINGS = {
    "Acid": {"Glide Mode": ("=", 2), "Glide Time": ("~", 60)},
}
# Per-pad instrument settings inside a kit, by note: (track name, note) -> settings, same format.
# For example, "tight and punchy" (2026-12-17) was a 909 (note 41) tail cut
# to ~250 ms. Classic-mode Simplers use the volume envelope, one-shot ones the fade; whichever names
# the pad's Simpler doesn't have are logged and skipped.
PAD_SETTINGS = {
    # The 909 tail trim ("tight", 2026-12-17) is off: slot A's kick is loved exactly as it sounds untrimmed.
    # ("Kicks", 41): {"Ve Attack": ("~", 0), "Ve Decay": ("~", 250), "Ve Sustain": 0.0, "Ve Release": ("~", 30),
    #                 "Fade Out": ("~", 250)},
}
PRESET_LOAD_TRIES = 200  # one per ~2 s, while Live's browser finishes indexing; a vibe set is ~60 loads

# Vibes (src/tools/vibes.ts, docs/JAM.md): slot E doesn't play a loop, it picks the vibe B, C and D
# play in. Every vibe has its own tracks, named "<slot> <Vibe> <Part>" ("3 Electro Bass"); a card plays
# its row on the track of the vibe that's on. E's track ("5 Vibes") holds one silent clip per vibe,
# named for it: drop E3 and every B and C loop playing moves to the same row of vibe 3 on the next
# bar. Lifting E keeps the vibe. vibes.json, written beside this script by make-loop-set.ts, names
# the vibes and says where each vibe track's instrument comes from (a kit, a Simpler preset, a
# Core Library sample, or "as" one of the PRESETS above).
VIBES_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "vibes.json")
VIBES_TRACK = "Vibes"
# What an E card does besides loading its vibe. On 2026-12-18 swapping the playing loops AND filling
# empty spots together was "so over the top... jarring", so both went off. On 2026-12-20 a quiet E with
# cards down "didn't land" ("WHY NOT E?!"), so the swap is back on its own: on the next bar every B, C
# and D loop playing moves to the same row of the new vibe. Empty spots stay empty.
VIBE_MOVES_PLAYING = True  # on: B, C and D loops playing jump to the same row of the new vibe, on the bar
VIBE_FILLS_EMPTY = False  # on: empty B and C spots play the vibe's row 1 while the E card is down
# 2026-12-20: an E card alone on the board was "absolute silent. No music." So when no B, C or D card
# is down (a kick on A is fine: E over a kick was still silent), it plays the vibe's drums and bass (row 1).
VIBE_FILLS_ALONE = True


def _read_vibes():
    try:
        with open(VIBES_FILE) as f:
            return json.load(f)
    except (IOError, ValueError):
        return {"vibes": [], "tracks": {}}


VIBE_DATA = _read_vibes()
VIBE_NAMES = VIBE_DATA.get("vibes", [])
VIBE_TRACKS = VIBE_DATA.get("tracks", {})


class Harmony(ControlSurface):

    def __init__(self, c_instance):
        ControlSurface.__init__(self, c_instance)
        self._cards = [None] * SLOTS
        self._next_clip = [0] * SLOTS  # "advance": index into the track's filled clips
        self._slot_track = [None] * SLOTS  # which track each occupied slot launched
        self._location = [None] * SLOTS  # (slot index, row) the bridge says the next card wants
        self._mapping_mode = False
        self._mappings = self._load_mappings()
        self._full_house = False
        self._key_params = []
        self._preset_tries = 0
        self._pending_start = {}  # (track, row) -> (slot, its real start marker, the bar it belongs to, ticks waited)
        self._vibe = VIBE_NAMES[0] if VIBE_NAMES else None  # the set opens in the first vibe
        self._auto = {}  # track slot (2-4) -> track an E card started there, because no card was down
        self.log_message("Harmony: loaded, %d vibes%s; grace %d ms" % (len(VIBE_NAMES), " (starting in %s)" % self._vibe if self._vibe else "", GRACE_MS))
        self.show_message("Harmony: DropMix connected")

    # Ask Live to forward the notes we care about to receive_midi instead of mapping them.
    def build_midi_map(self, midi_map_handle):
        ControlSurface.build_midi_map(self, midi_map_handle)
        handle = self._c_instance.handle()
        for note in [GATE_BASE + s for s in range(SLOTS)] + [BUTTON_NOTE, MODE_NOTE]:
            Live.MidiMap.forward_midi_note(handle, midi_map_handle, 0, note)
        for ch in list(range(1, 1 + SLOTS)) + [LOCATION_CHANNEL]:
            for note in range(128):
                Live.MidiMap.forward_midi_note(handle, midi_map_handle, ch, note)

    def receive_midi(self, midi_bytes):
        if len(midi_bytes) != 3:
            return ControlSurface.receive_midi(self, midi_bytes)
        status, note, velocity = midi_bytes
        kind, channel = status & 0xF0, status & 0x0F
        on = kind == NOTE_ON and velocity > 0
        off = kind == NOTE_OFF or (kind == NOTE_ON and velocity == 0)

        if channel == 0 and GATE_BASE <= note < GATE_BASE + SLOTS:
            slot = note - GATE_BASE
            if on:
                self._launch(slot)
            elif off:
                self._stop(slot)
        elif channel == 0 and note == MODE_NOTE and on:
            was, self._mapping_mode = self._mapping_mode, velocity >= 64
            if self._mapping_mode == was:
                return
            if self._mapping_mode:
                order = self._label_order()
                if order:
                    self._highlight(*order[0])
                self.show_message("Harmony: MAPPING MODE. Drop the %s card." % (self._label(*order[0]) if order else "first"))
            else:
                self.show_message("Harmony: live mode. %d cards mapped. Save the set to keep them." % len(self._mappings))
            self.log_message("Harmony: mapping mode %s" % ("on" if self._mapping_mode else "off"))
        elif channel == 0 and note == BUTTON_NOTE and on:
            self.song().is_playing = not self.song().is_playing
            self.log_message("Harmony: button -> transport %s" % ("play" if self.song().is_playing else "stop"))
        elif channel == LOCATION_CHANNEL and on:
            board, target = velocity // 16, velocity % 16
            if board < SLOTS and 1 <= target <= SLOTS:
                self._location[board] = (target - 1, note)
        elif 1 <= channel <= SLOTS and on:
            self._cards[channel - 1] = note
            self.log_message("Harmony: slot %d card %d" % (channel - 1, note))

    # Tell the bridge each slot's clip state, so the board can double-pulse a cued card.
    # Live calls update_display about every 100 ms; send changes, and everything every ~2 s in
    # case the bridge started after Live.
    def update_display(self):
        ControlSurface.update_display(self)
        self._state_ticks = (getattr(self, "_state_ticks", 0) + 1) % STATE_REFRESH_TICKS
        sent = getattr(self, "_sent_states", [None] * SLOTS)
        for slot in range(SLOTS):
            state = self._clip_state(slot)
            if state != sent[slot] or self._state_ticks == 0:
                self._send_midi((CC | STATE_CHANNEL, STATE_CC_BASE + slot, state))
                sent[slot] = state
        self._sent_states = sent
        self._listen()
        if self._pending_start:
            self._restore_starts()
        if not self._key_params and self._state_ticks == 0:
            self._watch_key()
        if self._preset_tries < PRESET_LOAD_TRIES and self._state_ticks == 10:
            self._load_preset()
        full = all(s == PLAYING for s in sent)
        if full and not self._full_house:
            self.show_message("Harmony: full house")
        self._full_house = full

    def _watch_key(self):
        for track in self.song().tracks:
            for device in track.devices:
                if device.class_name != "MidiPitcher":
                    continue
                for param in device.parameters:
                    if param.name == "Pitch":
                        listener = self._key_listener(param)
                        param.add_value_listener(listener)
                        self._key_params.append((param, listener))
        if self._key_params:
            self.log_message("Harmony: key %s minor on %d tracks" % (self._key_name(self._key_params[0][0]), len(self._key_params)))

    def _key_listener(self, param):
        return lambda: self._key_changed(param)

    def _key_changed(self, moved):
        # Setting the others fires their listeners too; they find nothing left to change.
        for param, _ in self._key_params:
            if param is not moved and param.value != moved.value:
                param.value = moved.value
        self.show_message("Harmony: key %s minor" % self._key_name(moved))

    def _key_name(self, param):
        return KEYS[int(round(param.value)) % 12]

    def _load_preset(self):
        # Load an instrument the way a drag from the browser would, so the preset arrives whole
        # (rack, macros, samples). One track per call: load_item acts on the selected track.
        self._preset_tries += 1
        for track in self.song().tracks:
            name = self._kind(track)
            if (name not in PRESETS and name not in VIBE_TRACKS) or not track.has_midi_input:
                continue
            if any(d.type == Live.Device.DeviceType.instrument for d in track.devices):
                if self._load_pad(track, name):
                    return
                if self._load_effect(track, name):
                    return
                self._retune(track, name)
                continue
            failed = getattr(self, "_instrument_failed", set())
            self._instrument_failed = failed
            if track.name in failed:
                continue
            browser = Live.Application.get_application().browser
            item, what = self._instrument_item(browser, name)
            if item is None or not item.is_loadable:
                if "sample" in VIBE_TRACKS.get(name, {}) and getattr(self, "_sample_misses", 0) >= 3:
                    failed.add(track.name)  # searching is slow; don't hold up every other track for it
                    self.log_message("Harmony: can't find %s; leaving %s empty this session" % (what, track.name))
                    continue
                self.log_message("Harmony: waiting for the browser to list %s" % what)
                return
            self.song().view.selected_track = track
            if len(track.devices):
                self.song().view.select_device(list(track.devices)[-1])
            self._unhotswap(browser)
            browser.load_item(item)
            instrument = next((d for d in track.devices if d.type == Live.Device.DeviceType.instrument), None)
            if instrument is None:
                # Never retry: whatever the load did instead, doing it again won't help.
                failed.add(track.name)
                self.log_message("Harmony: loading %s gave %s no instrument; leaving it empty" % (what, track.name))
                return
            self._apply(instrument, self._settings(name))
            self._apply_pads(instrument, name)
            self.log_message("Harmony: loaded %s onto %s (%s)" % (item.name, track.name, instrument.class_name))
            self.show_message("Harmony: %s loaded onto %s. Save the set to keep it." % (item.name, track.name))
            return
        self._preset_tries = PRESET_LOAD_TRIES  # every track has its instrument

    def _kind(self, track):
        """The name PRESETS, EFFECTS and VIBE_TRACKS know a track by: its name after the slot number,
        or for a vibe track that reuses an original one ("2 House Hats"), that one's ("Hats")."""
        name = track.name.split(" ", 1)[-1]
        return VIBE_TRACKS.get(name, {}).get("as", name)

    def _instrument_item(self, browser, name):
        """The browser item that loads a track's instrument, and a description for the log."""
        spec = VIBE_TRACKS.get(name)
        if spec is None:
            root, path = PRESETS[name]
        elif "kit" in spec:
            root, path = "drums", [spec["kit"]]
        elif "preset" in spec:
            root, path = spec["preset"]
        else:
            # A Core Library sample: loaded onto a MIDI track, Live puts it in a Simpler.
            return self._find_sample(browser, spec["sample"], None), "/".join(spec["sample"])
        return self._browse(getattr(browser, root), path), "/".join(path)

    def _settings(self, name):
        """A track's instrument settings: INSTRUMENT_SETTINGS, or a vibe track's from vibes.json."""
        if name in INSTRUMENT_SETTINGS:
            return INSTRUMENT_SETTINGS[name]
        settings = VIBE_TRACKS.get(name, {}).get("settings", {})
        return dict((k, tuple(v) if isinstance(v, list) else v) for k, v in settings.items())

    def _retune(self, track, name):
        """Apply the current settings to devices a saved set already holds, once per session, so
        tuning a sound only needs Live reopened."""
        tuned = getattr(self, "_tuned", set())
        if track.name in tuned:
            return
        tuned.add(track.name)
        self._tuned = tuned
        instrument = next((d for d in track.devices if d.type == Live.Device.DeviceType.instrument), None)
        self._apply(instrument, self._settings(name))
        self._apply_pads(instrument, name)
        for _, _, class_name, settings in EFFECTS.get(name, []):
            self._apply(next((d for d in track.devices if d.class_name == class_name), None), settings)

    def _load_pad(self, track, name):
        """Load the first empty pad of a rack in PAD_SAMPLES. True if it loaded one (or is waiting)."""
        samples = PAD_SAMPLES.get(name)
        failed = getattr(self, "_pad_failed", set())
        if not samples or track.name in failed:
            return False
        rack = next((d for d in track.devices if d.can_have_drum_pads), None)
        if rack is None:
            return False
        pads = list(rack.drum_pads)
        for i, path in enumerate(samples):
            pad = pads[PAD_BASE + i]
            done = getattr(self, "_pads_loaded", set())
            self._pads_loaded = done
            if (track.name, PAD_BASE + i) in done or (
                    len(pad.chains) and pad.name.rsplit(".", 1)[0] == path[-1].rsplit(".", 1)[0]):
                continue
            browser = Live.Application.get_application().browser
            item = self._find_sample(browser, path, None if path[0] in NOT_DRUMS else "Drums")
            if item is None:
                if getattr(self, "_sample_misses", 0) >= 3:  # searching is slow; don't stall Live for good
                    self.log_message("Harmony: giving up on %s's samples this session" % track.name)
                    failed.add(track.name)
                    self._pad_failed = failed
                    return False
                return True
            self.song().view.selected_track = track
            self.song().view.select_device(rack)
            rack.view.selected_drum_pad = pad
            try:
                browser.hotswap_target = pad
            except Exception as e:
                self.log_message("Harmony: can't target pad %d for loading (%s); leaving %s's pads empty" % (PAD_BASE + i, e, track.name))
                failed.add(track.name)
                self._pad_failed = failed
                return False
            browser.load_item(item)
            self._unhotswap(browser)
            if len(pad.chains):
                done.add((track.name, PAD_BASE + i))  # once per session, even if Live names the pad differently
                self.log_message("Harmony: %s pad %d = %s (pad named '%s')" % (track.name, PAD_BASE + i, path[-1], pad.name))
                if i == len(samples) - 1:
                    self.show_message("Harmony: %s rack built. Save the set to keep it." % track.name)
            else:
                # Never try again this session: a load that missed the pad may have replaced the rack.
                self.log_message("Harmony: loading %s didn't land on pad %d; stopping %s's rack build" % (path[-1], PAD_BASE + i, track.name))
                failed.add(track.name)
                self._pad_failed = failed
            return True
        return False

    def _unhotswap(self, browser):
        """Loading onto a drum pad points the browser at that pad, and it stays pointed there: the
        next load_item, meant for another track, would replace the pad instead (2026-12-17: the acid
        synth kept landing on D's snap pad). Clear it around every load."""
        try:
            browser.hotswap_target = None
        except Exception as e:
            self.log_message("Harmony: couldn't clear the browser's hotswap target (%s)" % e)

    def _find_sample(self, browser, path, folder="Drums"):
        """A Core Library sample (["FX Hit", "Vox Hey Crowd.aif"], under Samples/<folder>) in Live's
        browser. Its Samples category isn't laid out like the folder on disk, so try the likely
        paths, then search for the file by name. Gives up (None, logged) after a few tries."""
        found = getattr(self, "_samples", {})
        self._samples = found
        key = "/".join(path)
        if key in found:
            return found[key]
        under = [folder] if folder else []
        roots = [(getattr(browser, "samples", None), under + path),
                 (getattr(browser, "samples", None), ["Core Library"] + under + path),
                 (getattr(browser, "packs", None), ["Core Library", "Samples"] + under + path),
                 (getattr(browser, "drums", None) if folder == "Drums" else None, path)]
        for root, steps in roots:
            item = self._browse(root, steps) if root is not None else None
            if item is not None and item.is_loadable:
                found[key] = item
                return item
        for root in [getattr(browser, "samples", None), getattr(browser, "packs", None)]:
            item = self._search(root, path[-1], 6, [20000]) if root is not None else None
            if item is not None:
                self.log_message("Harmony: found %s by searching the browser" % path[-1])
                found[key] = item
                return item
        misses = getattr(self, "_sample_misses", 0) + 1
        self._sample_misses = misses
        if misses == 1:
            top = [c.name for c in browser.samples.children] if getattr(browser, "samples", None) else []
            self.log_message("Harmony: can't find %s yet. Samples holds: %s" % (key, ", ".join(top[:20])))
        return None

    def _search(self, item, name, depth, budget):
        """Depth-first search for a loadable item called name (with or without its extension)."""
        stem = name.rsplit(".", 1)[0]
        for child in item.children:
            budget[0] -= 1
            if budget[0] <= 0:
                return None
            if child.is_loadable and (child.name == name or child.name.rsplit(".", 1)[0] == stem):
                return child
            if depth > 0 and child.is_folder:
                hit = self._search(child, name, depth - 1, budget)
                if hit is not None or budget[0] <= 0:
                    return hit
        return None

    def _load_effect(self, track, name):
        """Load the first of the track's EFFECTS it doesn't have yet. True if one was loaded."""
        for root, path, class_name, settings in EFFECTS.get(name, []):
            if any(d.class_name == class_name for d in track.devices):
                continue
            browser = Live.Application.get_application().browser
            item = self._browse(getattr(browser, root), path)
            if item is None or not item.is_loadable:
                self.log_message("Harmony: %s isn't available here; skipping it" % "/".join(path))
                continue
            self.song().view.selected_track = track
            self.song().view.select_device(list(track.devices)[-1])
            self._unhotswap(browser)
            browser.load_item(item)
            device = next((d for d in track.devices if d.class_name == class_name), None)
            self._apply(device, settings)
            self.log_message("Harmony: loaded %s onto %s%s" % (path[-1], track.name, "" if device else " (settings not applied)"))
            return True
        return False

    def _apply_pads(self, rack, name):
        """PAD_SETTINGS for a kit's pads: the first instrument on each pad's first chain."""
        if rack is None or not rack.can_have_drum_pads:
            return
        pads = list(rack.drum_pads)
        for (track_name, note), settings in PAD_SETTINGS.items():
            if track_name != name or not len(pads[note].chains):
                continue
            chain = pads[note].chains[0]
            self._apply(next((d for d in chain.devices if d.type == Live.Device.DeviceType.instrument), None), settings)

    def _apply(self, device, settings):
        """Set parameters by name as fractions of their range; log what the device really calls
        them, so a name that didn't match is easy to spot and fix."""
        if device is None or not settings:
            return
        params = list(device.parameters)
        applied = []
        for param in params:
            if param.name in settings:
                want = settings[param.name]
                if isinstance(want, tuple) and want[0] == "~":
                    value = self._seek(param, want[1])
                elif isinstance(want, tuple):
                    value = want[1]
                else:
                    value = param.min + want * (param.max - param.min)
                param.value = max(param.min, min(param.max, value))
                applied.append("%s=%s" % (param.name, param.str_for_value(param.value)))
        missing = [k for k in settings if k not in [p.name for p in params]]
        self.log_message("Harmony: %s set %s%s" % (device.class_name, ", ".join(applied),
                         ("  (no such params: %s)" % ", ".join(missing)) if missing else ""))

    def _seek(self, param, target):
        """The raw value at which Live displays target (e.g. 60 for "60.0 ms"), by bisection.
        Knobs display a number that rises with the value, whatever curve sits between."""
        def shown(v):
            # Knobs change units as they turn ("950 Hz" then "1.20 kHz", "900 ms" then "1.20 s"),
            # so read kHz and seconds back into Hz and ms.
            m = re.search(r"(-?\d+(?:\.\d+)?)\s*(k?)(Hz|ms|s)?", param.str_for_value(v))
            if not m:
                return 0.0
            n = float(m.group(1))
            return n * (1000 if m.group(2) == "k" or m.group(3) == "s" else 1)
        lo, hi = param.min, param.max
        for _ in range(30):
            mid = (lo + hi) / 2.0
            if shown(mid) < target:
                lo = mid
            else:
                hi = mid
        return (lo + hi) / 2.0

    def _browse(self, item, path):
        for name in path:
            item = next((c for c in item.children if c.name == name or c.name.rsplit(".", 1)[0] == name), None)
            if item is None:
                return None
        return item

    def disconnect(self):
        for param, listener in self._key_params:
            if param.value_has_listener(listener):
                param.remove_value_listener(listener)
        ControlSurface.disconnect(self)

    def _clip_state(self, slot):
        t = self._slot_track[slot]
        tracks = list(self.song().tracks)
        candidates = [t] if t is not None else self._live_tracks(slot)
        states = [STOPPED]
        for i in candidates:
            if i < len(tracks):
                track = tracks[i]
                states.append(QUEUED if track.fired_slot_index >= 0 else PLAYING if track.playing_slot_index >= 0 else STOPPED)
        return QUEUED if QUEUED in states else max(states)

    def _load_mappings(self):
        try:
            data = self.song().get_data(MAPPINGS_KEY, {})
            if data:
                self.log_message("Harmony: %d card mappings from the set" % len(data))
                return dict(data)
        except Exception as e:
            self.log_message("Harmony: couldn't read mappings from the set (%s)" % e)
        try:
            with open(MAPPINGS_FILE) as f:
                data = json.load(f).get("mappings", {})
            self.log_message("Harmony: %d card mappings from %s" % (len(data), MAPPINGS_FILE))
            return dict((str(k), list(v)) for k, v in data.items())
        except (IOError, ValueError) as e:
            self.log_message("Harmony: no mappings file yet (%s)" % e)
            return {}

    def _save_mappings(self):
        try:
            self.song().set_data(MAPPINGS_KEY, self._mappings)
        except Exception as e:
            self.log_message("Harmony: couldn't store mappings in the set (%s)" % e)
        # The file backup: written whole to a temp file, then renamed over the old one.
        try:
            tmp = MAPPINGS_FILE + ".tmp"
            with open(tmp, "w") as f:
                json.dump({"mappings": self._mappings,
                           "labels": dict((k, self._label(v[0], v[1])) for k, v in self._mappings.items())},
                          f, indent=1, sort_keys=True)
            os.rename(tmp, MAPPINGS_FILE)
        except Exception as e:
            self.log_message("Harmony: couldn't write %s (%s)" % (MAPPINGS_FILE, e))

    def _map_card(self, slot):
        card = self._cards[slot]
        if card is None:
            self.show_message("Harmony: that card's number didn't arrive. Lift it and try again.")
            return
        clip_slot = self.song().view.highlighted_clip_slot
        tracks = list(self.song().tracks)
        if clip_slot is None:
            self.show_message("Harmony: click a clip slot first")
            return
        track = clip_slot.canonical_parent
        t = tracks.index(track)
        c = list(track.clip_slots).index(clip_slot)
        self._mappings[str(card)] = [t, c]
        self._save_mappings()
        name = clip_slot.clip.name if clip_slot.has_clip else "(empty)"
        # Tell the bridge, so its log confirms every mapping (and flags a card that wasn't).
        for i, value in enumerate([self._slot_of(track) or t + 1, c + 1, card & 127, card >> 7]):
            self._send_midi((CC | STATE_CHANNEL, MAPPED_CC + i, value))
        self.show_message("Harmony: card %d = %s  %s.  Write %s on it." % (card, self._label(t, c), name, self._label(t, c)))
        self.log_message("Harmony: card %d mapped to %s (%s / %s)" % (card, self._label(t, c), track.name, name))
        self._fire(slot, t, c)  # play it, so you hear what you just mapped
        # Move on to the next label, so a sorted deck maps by dropping cards in order.
        order = self._label_order()
        if (t, c) in order:
            i = order.index((t, c))
            if i + 1 < len(order):
                self._highlight(*order[i + 1])
                self.show_message("Harmony: card %d = %s  %s.  Next: %s" % (card, self._label(t, c), name, self._label(*order[i + 1])))
            else:
                self.show_message("Harmony: card %d = %s  %s.  That's the last one. Press m, then save." % (card, self._label(t, c), name))

    def _label_order(self):
        """Every mappable position as (track, row), in label order: slot by slot, down the rows.
        A slot with one track offers every row, empty or not; a slot spread over several tracks
        offers the rows where one of them has a clip."""
        tracks = list(self.song().tracks)
        order = []
        for slot in range(SLOTS):
            mine = self._live_tracks(slot)
            if len(mine) == 1:
                order += [(mine[0], c) for c in range(len(tracks[mine[0]].clip_slots))]
            else:
                order += [(t, c) for c, t in sorted((c, t) for t in mine
                                                    for c in range(len(tracks[t].clip_slots)) if tracks[t].clip_slots[c].has_clip)]
        return order

    def _highlight(self, t, c):
        view = self.song().view
        track = list(self.song().tracks)[t]
        view.selected_track = track
        view.selected_scene = list(self.song().scenes)[c]
        view.highlighted_clip_slot = track.clip_slots[c]

    def _fire(self, slot, t, c, owner=True):
        tracks = list(self.song().tracks)
        if t >= len(tracks) or c >= len(tracks[t].clip_slots) or not tracks[t].clip_slots[c].has_clip:
            return False
        if owner:
            self._slot_track[slot] = t
            self._take_over(t)
        clip_slot = tracks[t].clip_slots[c]
        track = tracks[t]
        song = self.song()
        if song.is_playing and track.playing_slot_index == c and track.fired_slot_index == -1:
            self.log_message("Harmony: slot %d %s is already playing; left alone" % (slot, self._label(t, c)))
            return True
        self._watch(slot, clip_slot.clip)
        if not self._fire_late(slot, clip_slot, (t, c)):
            clip_slot.fire()
        if not song.is_playing:
            song.is_playing = True
        self.show_message("Harmony: %s  %s" % (self._label(t, c), clip_slot.clip.name))
        self.log_message("Harmony: slot %d launch %s '%s' at beat %.3f" % (slot, self._label(t, c), clip_slot.clip.name, song.current_song_time))
        return True

    def _restore_starts(self):
        """Put back the start marker of each grace-launched clip once it's playing (Live calls
        update_display every ~100 ms; the clip started within milliseconds of firing). Also logs
        how far the clip is from where it would be had it launched on the bar: tune LEAD_MS by it."""
        tracks = list(self.song().tracks)
        for key, (slot, start, bar, waited) in list(self._pending_start.items()):
            t, c = key
            clip_slot = tracks[t].clip_slots[c] if t < len(tracks) and c < len(tracks[t].clip_slots) else None
            clip = clip_slot.clip if clip_slot is not None and clip_slot.has_clip else None
            if clip is not None and not clip.is_playing and waited < 10:
                self._pending_start[key] = (slot, start, bar, waited + 1)
                continue
            del self._pending_start[key]
            if clip is None:
                continue
            clip.start_marker = start
            if clip.is_playing:
                song = self.song()
                ahead = song.current_song_time - bar
                if clip.looping:
                    ahead = start + ahead
                    length = clip.loop_end - clip.loop_start
                    while ahead >= clip.loop_end:
                        ahead -= length
                    err = clip.playing_position - ahead
                else:
                    err = clip.playing_position - start - ahead
                self.log_message("Harmony: slot %d grace start, err %+.1f ms" % (slot, err * 60000.0 / song.tempo))

    def _bar_beats(self):
        song = self.song()
        return song.signature_numerator * 4.0 / song.signature_denominator

    def _late(self):
        """Beats since the last bar line, or None when the transport is stopped."""
        song = self.song()
        return song.current_song_time % self._bar_beats() if song.is_playing else None

    def _now(self, action):
        """Run a launch or stop unquantized, then put the set's quantization back."""
        song = self.song()
        q = song.clip_trigger_quantization
        song.clip_trigger_quantization = Live.Song.Quantization.q_no_q
        try:
            action()
        finally:
            song.clip_trigger_quantization = q

    def _fire_late(self, slot, clip_slot, key):
        """Start a clip that arrived just after the bar line, in phase. False to launch normally."""
        late = self._late()
        clip = clip_slot.clip
        song = self.song()
        if late is None or late * 60000.0 / song.tempo >= GRACE_MS or not (clip.is_midi_clip or clip.warping):
            return False
        lead = LEAD_MS / 1000.0 * song.tempo / 60.0
        offset = late + lead
        # A clip re-fired before its marker was put back: start from its real marker, not the shifted one.
        start = self._pending_start[key][1] if key in self._pending_start else clip.start_marker
        if clip.looping and start + offset >= clip.loop_end:
            return False
        # Start the clip partway in, then put its start marker back once it's playing.
        clip.start_marker = start + offset
        self._pending_start[key] = (slot, start, song.current_song_time - late, 0)
        self._now(clip_slot.fire)
        self.log_message("Harmony: slot %d grace launch, %.3f beats after the bar" % (slot, late))
        return True

    def _launch(self, slot):
        self._launch_card(slot)
        self._log_state()

    def _launch_card(self, slot):
        location, self._location[slot] = self._location[slot], None
        if location is not None:
            return self._play_location(slot, *location)
        if self._mapping_mode:
            return self._map_card(slot)
        mapped = self._mappings.get(str(self._cards[slot]))
        if mapped and mapped[0] < len(self.song().tracks) and self._play(slot, mapped[0], mapped[1]):
            return
        tracks = list(self.song().tracks)
        clips = sorted((c, t) for t in self._live_tracks(slot)
                       for c in range(len(tracks[t].clip_slots)) if tracks[t].clip_slots[c].has_clip)
        if not clips:
            self.log_message("Harmony: slot %d has no clip" % slot)
            return
        if CLIP_CHOICE == "advance":
            n = self._next_clip[slot] % len(clips)
            self._next_clip[slot] = n + 1
        else:
            # "card": card N plays the slot's Nth clip, wrapping round when it has fewer.
            n = (self._cards[slot] or 0) % len(clips)
        c, t = clips[n]
        self._play(slot, t, c)

    def _play_location(self, board, target, row):
        """Play the clip at a location: the row on the target slot's track (or, for a slot spread
        over several tracks, whichever of them has a clip in that row)."""
        tracks = list(self.song().tracks)
        mine = self._live_tracks(target)
        holder = next((t for t in mine if row < len(tracks[t].clip_slots) and tracks[t].clip_slots[row].has_clip), None)
        if holder is None:
            label = "%s%d" % (chr(ord("A") + target), row + 1)
            self.show_message("Harmony: %s is empty. Drop a loop there." % label)
            self.log_message("Harmony: slot %d wants %s, which is empty" % (board, label))
            return
        self._play(board, holder, row)

    def _slot_tracks(self, slot):
        """Indices of the tracks a board slot plays: those named "<slot+1> ...", else track slot."""
        tracks = list(self.song().tracks)
        mine = [t for t, track in enumerate(tracks) if self._slot_of(track) == slot + 1]
        return mine or ([slot] if slot < len(tracks) else [])

    def _live_tracks(self, slot):
        """The slot's tracks a card plays now: those of the vibe that's on, and any that belong to no vibe."""
        tracks = list(self.song().tracks)
        mine = self._slot_tracks(slot)
        on = [t for t in mine if self._vibe_of(tracks[t]) in (None, self._vibe)]
        return on or mine

    def _vibe_of(self, track):
        """The vibe a track plays in ("3 Electro Bass" -> "Electro"), or None for one that isn't a vibe's."""
        words = track.name.split(" ")
        return words[1] if len(words) >= 3 and self._slot_of(track) and words[1] in VIBE_NAMES else None

    def _is_vibes(self, t):
        track = list(self.song().tracks)[t]
        return track.name.split(" ", 1)[-1] == VIBES_TRACK

    def _play(self, board, t, c):
        """Play a location: a loop, or on the Vibes track, a change of vibe."""
        if self._is_vibes(t):
            return self._switch_vibe(board, t, c)
        return self._fire(board, t, c)

    def _switch_vibe(self, board, t, c):
        """Switch B and C to the vibe named by the clip at (t, c), on the next bar line (or now,
        in phase, for a card the board read just after it: the same grace as a loop). Each loop
        playing moves to the same row of the new vibe; the old one stops as the new one starts."""
        tracks = list(self.song().tracks)
        clip_slot = tracks[t].clip_slots[c]
        if not clip_slot.has_clip:
            return False
        vibe = clip_slot.clip.name
        self._fire(board, t, c)  # silent: shows the vibe on Live's grid and lights the E card
        if vibe not in VIBE_NAMES:
            self.log_message("Harmony: no vibe called '%s' (vibes.json has %s)" % (vibe, ", ".join(VIBE_NAMES)))
            return True
        late = self._late()
        now = late is not None and late * 60000.0 / self.song().tempo < GRACE_MS
        was, self._vibe = self._vibe, vibe
        moved = []
        for b in range(SLOTS) if vibe != was and VIBE_MOVES_PLAYING else []:
            old = self._slot_track[b]
            if old is None or old >= len(tracks) or self._vibe_of(tracks[old]) is None:
                continue
            track = tracks[old]
            row = track.fired_slot_index if track.fired_slot_index >= 0 else track.playing_slot_index
            if row < 0:
                continue
            new = next((n for n in self._live_tracks(self._slot_of(track) - 1)
                        if n != old and row < len(tracks[n].clip_slots) and tracks[n].clip_slots[row].has_clip), None)
            if new is None:
                continue
            self._fire(b, new, row)
            if now:
                self._now(track.stop_all_clips)
            else:
                track.stop_all_clips()  # quantized: out on the same bar line the new one comes in
            moved.append(self._label(new, row))
        alone = all(self._slot_track[s] is None for s in (1, 2, 3))  # the kick doesn't count
        started = self._fill(board, now) if VIBE_FILLS_EMPTY or (VIBE_FILLS_ALONE and alone) else []
        self.show_message("Harmony: vibe %s" % vibe)
        self.log_message("Harmony: vibe %s -> %s%s, moving %s; E plays %s" % (
            was, vibe, " now (grace)" if now else " on the next bar", ", ".join(moved) or "nothing", ", ".join(started) or "nothing"))
        return True

    def _fill(self, board, now):
        """2026-12-18: an E card on its own was silent ("E2 doesn't do anything"). So the vibe plays
        itself: every B and C spot with no card down gets the vibe's first row, until a card
        lands there (it takes over) or the E card is lifted (they stop at the end of the bar)."""
        tracks = list(self.song().tracks)
        carded = set(self._slot_of(tracks[t]) for t in self._slot_track if t is not None and t < len(tracks))
        started = []
        for slot in (1, 2):  # B and C: D is the wildcard, yours to play (2026-12-18)
            if slot + 1 in carded:
                continue
            new = next((n for n in self._live_tracks(slot) if len(tracks[n].clip_slots) and tracks[n].clip_slots[0].has_clip), None)
            old = self._auto.get(slot + 1)
            if new is None:
                continue
            self._auto[slot + 1] = new
            if old == new and tracks[new].playing_slot_index == 0:
                continue
            self._fire(board, new, 0, owner=False)
            if old is not None and old != new:
                self._now(tracks[old].stop_all_clips) if now else tracks[old].stop_all_clips()
            started.append(self._label(new, 0))
        return started

    def _take_over(self, t):
        """A card landing on a spot the E card was filling takes it over."""
        track = list(self.song().tracks)[t]
        slot = self._slot_of(track)
        old = self._auto.pop(slot, None) if slot else None
        if old is not None and old != t:
            list(self.song().tracks)[old].stop_all_clips()

    def _unfill(self):
        """The E card's lifted: what it was playing stops at the end of the bar. The vibe stays."""
        tracks = list(self.song().tracks)
        for slot, t in list(self._auto.items()):
            if t < len(tracks):
                tracks[t].stop_all_clips()
        if self._auto:
            self.log_message("Harmony: E lifted; stopping %s" % ", ".join(tracks[t].name for t in self._auto.values()))
        self._auto = {}

    def _slot_of(self, track):
        first = track.name.split(" ", 1)[0]
        return int(first) if first.isdigit() else None

    def _label(self, t, c):
        """What goes on a card's tape: the slot's letter, then the row from 1. Slot 5 row 3 is "E3"."""
        slot = self._slot_of(list(self.song().tracks)[t]) or t + 1
        return "%s%d" % (chr(ord("A") + slot - 1), c + 1)

    def _listen(self):
        """2026-12-20 ("the only cards working seemingly are the raw techno cards"): the log said
        loops launched, not whether they made a sound. Every ~2 s while the song plays, log the
        loudest output-meter peak of each track with a clip playing; SILENT marks one at zero."""
        song = self.song()
        peaks = getattr(self, "_peaks", {})
        if song.is_playing:
            for track in song.tracks:
                if track.playing_slot_index >= 0:
                    peaks[track.name] = max(peaks.get(track.name, 0.0), track.output_meter_level)
        self._listen_ticks = (getattr(self, "_listen_ticks", 0) + 1) % 20
        if self._listen_ticks == 0 and peaks:
            self.log_message("Harmony: hear: " + " | ".join(
                "%s %.2f%s" % (name, level, " SILENT" if level < 0.01 else "") for name, level in sorted(peaks.items())))
            peaks = {}
        self._peaks = peaks

    # TODO: the "_harmony_watched" marker doesn't stick on Live's clip objects, so a re-launched
    # clip gets a second listener and its start is logged twice. Harmless; track watched clips in a dict.
    def _watch(self, slot, clip):
        # Log the song position when the clip actually starts and stops, to verify quantization.
        if getattr(clip, "_harmony_watched", False):
            return

        def on_playing():
            verb = "started" if clip.is_playing else "stopped"
            self.log_message("Harmony: slot %d %s %s at beat %.3f" % (slot, clip.name, verb, self.song().current_song_time))

        clip.add_playing_status_listener(on_playing)
        try:
            clip._harmony_watched = True
        except AttributeError:
            pass

    def _stop(self, slot):
        # The bridge re-sends "slot empty" every few seconds so the board stays the source of
        # truth; only act (and log) when something is actually playing or queued.
        t = self._slot_track[slot]
        self._slot_track[slot] = None
        tracks = list(self.song().tracks)
        if t is not None and t < len(tracks) and self._is_vibes(t):
            self._unfill()
        for i in ([t] if t is not None else self._slot_tracks(slot)):
            # The E card's own parts aren't any board slot's; only lifting E stops them.
            if t is None and i in self._auto.values():
                continue
            # Another occupied slot may have launched this track (a mapped card); leave it playing.
            if i >= len(tracks) or any(other == i for other in self._slot_track if other is not None):
                continue
            track = tracks[i]
            if track.playing_slot_index >= 0 or track.fired_slot_index >= 0:
                track.stop_all_clips()  # quantized: it plays to the end of the bar
                self.log_message("Harmony: slot %d stop %s" % (slot, track.name))
        # 2026-12-18 ("the board is confused"): lifting a B, C or D card while E was down left the
        # spot silent, though E had been playing it before the card landed. E backs every empty spot,
        # so the vibe's row 1 comes back on the next bar (firing it there replaces the queued stop).
        if t is not None and t < len(tracks) and not self._is_vibes(t):
            e = next((b for b, x in enumerate(self._slot_track) if x is not None and x < len(tracks) and self._is_vibes(x)), None)
            if e is not None and VIBE_FILLS_EMPTY:
                self._fill(e, False)
        if t is not None:
            self._log_state()

    def _log_state(self):
        """One line with what the set is doing, so the log always says where things stand:
        "state: vibe Electro | A A8 card | B B1 E | C C12 card | D - | E E2 card". "card" is a card on the
        board; "E" is the E card's own part; "?" is playing with neither (a click in Live)."""
        tracks = list(self.song().tracks)
        owned = set(t for t in self._slot_track if t is not None)
        parts = []
        for slot in range(SLOTS):
            what = "-"
            for t in self._slot_tracks(slot):
                track = tracks[t]
                row = track.fired_slot_index if track.fired_slot_index >= 0 else track.playing_slot_index
                if row >= 0:
                    who = "card" if t in owned else "E" if t in self._auto.values() else "?"
                    what = "%s %s%s" % (self._label(t, row), who, " queued" if track.fired_slot_index >= 0 else "")
                    break
            parts.append("%s %s" % (chr(ord("A") + slot), what))
        self.log_message("Harmony: state: vibe %s | %s" % (self._vibe, " | ".join(parts)))
