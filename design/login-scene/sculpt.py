"""Sculpts one person and keeps the result in out/cast_<name>.blend: sculpt.py nurse|student|waiting|doctor"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
name = start.ARGS[0]
start.begin("cast_" + name)
import cast
cast.sculpt(name)
start.say("done")
