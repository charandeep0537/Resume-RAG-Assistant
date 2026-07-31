"""Backend Python package init files."""
import sys
import re

try:
    import regex
except ImportError:
    sys.modules["regex"] = re

