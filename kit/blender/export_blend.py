"""Exports the models of a .blend file. Called by "kit.ts build <room> --blend=<file>"."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio_kit import export_collections

args = sys.argv[sys.argv.index("--") + 1 :]
export_collections(args[0], args[1:])
