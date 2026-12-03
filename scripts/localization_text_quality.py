"""Shared checks for source-bound translation candidates and saved display copy."""
import re


def punctuation_replaces_prose(source, translation):
    """Detect punctuation placeholders for prose without rejecting symbolic labels."""
    return (re.fullmatch(r"[\s.\-–—_?!|~:;…*=•]+", translation) is not None
            and len(re.findall(r"[A-Za-z]{2,}", source)) >= 3)
