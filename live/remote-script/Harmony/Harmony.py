# Harmony control surface for Ableton Live 10 (Python 2.7).
#
# Listens on the "DropMix" MIDI port written by the Harmony bridge (src/bridge.ts):
#   ch 2+s note N   on   -> card number N is in slot s (sent just before the slot's gate note)
#   ch 1 note 36+s  on   -> card placed in slot s: launch row N of track s (global launch quantization)
#   ch 1 note 36+s  off  -> card lifted from slot s: stop track s (quantized)
#   ch 1 note 60    on   -> big button: toggle transport
# Card N plays row N on whichever slot it lands in, wrapping round the track's clips, so a loop
# set (src/tools/make-loop-set.ts) gives every card a different loop per slot. A set with one clip
# per track plays that clip for every card.
#
# Sends back on its Output port (also "DropMix"): ch 16 CC 20+s = slot s clip state
# (0 stopped, 1 queued, 2 playing). Turn on Sync for that output too: the bridge pulses the
# board's lights to Live's MIDI clock.
#
# Installed by live/install-remote-script.sh into ~/Music/Ableton/User Library/Remote Scripts/.
# Select it in Live: Preferences > Link MIDI > Control Surface "Harmony", Input and Output "DropMix".
from __future__ import absolute_import

import Live
from _Framework.ControlSurface import ControlSurface

SLOTS = 5
GATE_BASE = 36
BUTTON_NOTE = 60
NOTE_ON, NOTE_OFF = 0x90, 0x80

# Clip state back to the bridge (src/pulse.ts): ch 16 CC 20+s.
CC = 0xB0
STATE_CHANNEL = 15
STATE_CC_BASE = 20
STOPPED, QUEUED, PLAYING = 0, 1, 2
STATE_REFRESH_TICKS = 20


class Harmony(ControlSurface):

    def __init__(self, c_instance):
        ControlSurface.__init__(self, c_instance)
        self._cards = [None] * SLOTS
        self._full_house = False
        self.log_message("Harmony: loaded")
        self.show_message("Harmony: DropMix connected")

    # Ask Live to forward the notes we care about to receive_midi instead of mapping them.
    def build_midi_map(self, midi_map_handle):
        ControlSurface.build_midi_map(self, midi_map_handle)
        handle = self._c_instance.handle()
        for note in [GATE_BASE + s for s in range(SLOTS)] + [BUTTON_NOTE]:
            Live.MidiMap.forward_midi_note(handle, midi_map_handle, 0, note)
        for ch in range(1, 1 + SLOTS):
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
        elif channel == 0 and note == BUTTON_NOTE and on:
            self.song().is_playing = not self.song().is_playing
            self.log_message("Harmony: button -> transport %s" % ("play" if self.song().is_playing else "stop"))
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
        full = all(s == PLAYING for s in sent)
        if full and not self._full_house:
            self.show_message("Harmony: full house")
        self._full_house = full

    def _clip_state(self, slot):
        track = self._track(slot)
        if track is None:
            return STOPPED
        if track.fired_slot_index >= 0:
            return QUEUED
        return PLAYING if track.playing_slot_index >= 0 else STOPPED

    def _track(self, slot):
        tracks = self.song().tracks
        return tracks[slot] if slot < len(tracks) else None

    def _launch(self, slot):
        track = self._track(slot)
        if track is None:
            return
        slots = list(track.clip_slots)
        filled = [i for i in range(len(slots)) if slots[i].has_clip]
        card = self._cards[slot]
        if card is not None and filled:
            # Card N plays the track's Nth clip, wrapping round when the track has fewer.
            order = [filled[card % len(filled)]]
        else:
            # No card number yet: prefer the clip in the selected scene, then the track's first clip.
            scenes = list(self.song().scenes)
            selected = scenes.index(self.song().view.selected_scene)
            order = [selected] + [i for i in range(len(slots)) if i != selected]
        for i in order:
            if slots[i].has_clip:
                song = self.song()
                clip = slots[i].clip
                self._watch(slot, clip)
                slots[i].fire()
                if not song.is_playing:
                    song.is_playing = True
                self.log_message("Harmony: slot %d launch '%s' at beat %.3f (quantization %s, playing %s)" % (
                    slot, clip.name, song.current_song_time, song.clip_trigger_quantization, song.is_playing))
                return
        self.log_message("Harmony: slot %d has no clip" % slot)

    # TODO: the "_harmony_watched" marker doesn't stick on Live's clip objects, so a re-launched
    # clip gets a second listener and its start is logged twice. Harmless; track watched clips in a dict.
    def _watch(self, slot, clip):
        # Log the song position when the clip actually starts, to verify launch quantization.
        if getattr(clip, "_harmony_watched", False):
            return

        def on_playing():
            if clip.is_playing:
                self.log_message("Harmony: slot %d started at beat %.3f" % (slot, self.song().current_song_time))

        clip.add_playing_status_listener(on_playing)
        try:
            clip._harmony_watched = True
        except AttributeError:
            pass

    def _stop(self, slot):
        # The bridge re-sends "slot empty" every few seconds so the board stays the source of
        # truth; only act (and log) when something is actually playing or queued.
        track = self._track(slot)
        if track is not None and (track.playing_slot_index >= 0 or track.fired_slot_index >= 0):
            track.stop_all_clips()
            self.log_message("Harmony: slot %d stop" % slot)
