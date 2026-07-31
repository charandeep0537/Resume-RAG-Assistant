"""
Section Detector — identifies structural resume sections from text.
Supports standard sections: Professional Summary, Education, Experience, Projects,
Technical Skills, Soft Skills, Certifications, Publications, Awards, Languages, Links, etc.
"""
import re
from typing import Dict, List, Optional, Tuple

SECTION_PATTERNS: Dict[str, List[str]] = {
    "Professional Summary": [
        r"^professional\s+summary",
        r"^summary",
        r"^about\s+me",
        r"^profile",
        r"^executive\s+summary",
        r"^career\s+objective",
        r"^objective",
    ],
    "Education": [
        r"^education",
        r"^academic\s+background",
        r"^academic\s+qualifications",
        r"^educational\s+background",
        r"^qualifications",
    ],
    "Experience": [
        r"^experience",
        r"^work\s+experience",
        r"^employment\s+history",
        r"^professional\s+experience",
        r"^work\s+history",
        r"^career\s+history",
        r"^internships",
    ],
    "Projects": [
        r"^projects",
        r"^personal\s+projects",
        r"^academic\s+projects",
        r"^key\s+projects",
        r"^featured\s+projects",
    ],
    "Technical Skills": [
        r"^technical\s+skills",
        r"^skills",
        r"^technologies",
        r"^tech\s+stack",
        r"^programming\s+languages",
        r"^core\s+competencies",
        r"^tools\s+&\s+technologies",
    ],
    "Soft Skills": [
        r"^soft\s+skills",
        r"^interpersonal\s+skills",
        r"^strengths",
    ],
    "Certifications": [
        r"^certifications",
        r"^licenses\s+&\s+certifications",
        r"^certificates",
        r"^professional\s+certifications",
    ],
    "Publications": [
        r"^publications",
        r"^research\s+papers",
        r"^research\s+&\s+publications",
    ],
    "Awards": [
        r"^awards",
        r"^honors\s+&\s+awards",
        r"^achievements",
        r"^accomplishments",
    ],
    "Leadership": [
        r"^leadership",
        r"^extracurricular",
        r"^volunteer\s+experience",
        r"^activities",
    ],
    "Languages": [
        r"^languages",
        r"^language\s+proficiency",
    ],
    "Links & Portfolio": [
        r"^links",
        r"^portfolio",
        r"^github",
        r"^linkedin",
        r"^social\s+links",
    ],
}


class SectionDetector:
    """Detects resume sections and splits text by section headers."""

    def __init__(self):
        # Compile patterns for fast matching
        self.compiled_patterns: List[Tuple[str, re.Pattern]] = []
        for section_name, patterns in SECTION_PATTERNS.items():
            for p in patterns:
                pattern = re.compile(rf"^\s*(?:[\#\*\-•\d\.\s]+)?({p})(?:\s*[\:\-\#\*\s]*)?$", re.IGNORECASE)
                self.compiled_patterns.append((section_name, pattern))

    def detect_section_header(self, line: str) -> Optional[str]:
        """Check if a line corresponds to a section header."""
        clean_line = line.strip()
        if not clean_line or len(clean_line) > 50:
            return None

        for section_name, pattern in self.compiled_patterns:
            if pattern.match(clean_line):
                return section_name
        return None

    def parse_sections(self, text: str) -> List[Dict[str, str]]:
        """
        Parse text into section dicts:
        [{"section": "Experience", "content": "..."}, ...]
        """
        lines = text.splitlines()
        sections: List[Dict[str, str]] = []
        current_section = "General"
        current_lines: List[str] = []

        for line in lines:
            detected = self.detect_section_header(line)
            if detected:
                if current_lines:
                    content = "\n".join(current_lines).strip()
                    if content:
                        sections.append({"section": current_section, "content": content})
                current_section = detected
                current_lines = [line]
            else:
                current_lines.append(line)

        if current_lines:
            content = "\n".join(current_lines).strip()
            if content:
                sections.append({"section": current_section, "content": content})

        return sections
