from __future__ import absolute_import
from .Harmony import Harmony


def create_instance(c_instance):
    return Harmony(c_instance)
