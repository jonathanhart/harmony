from __future__ import absolute_import
from . import Harmony as _module

try:
    from importlib import reload  # Live 11+ (Python 3)
except ImportError:
    pass  # Live 10 (Python 2): reload is a builtin


def create_instance(c_instance):
    # 2026-12-20 ("I shouldn't have to quit live"): Live keeps the module it imported first, so a
    # new Harmony.py only took effect after quitting Live. Reload it every time Live makes the
    # control surface: picking None, then Harmony again in Link MIDI settings loads the new code.
    reload(_module)
    return _module.Harmony(c_instance)
