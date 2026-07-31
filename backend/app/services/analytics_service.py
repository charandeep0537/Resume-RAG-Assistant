import datetime
import re
from typing import Dict, List, Any

from app.rag.section_detector import SectionDetector

KEYWORD_CATEGORIES: Dict[str, List[str]] = {
    "programming_languages": [
        "python", "javascript", "typescript", "java", "c++", "c#", "go", "golang",
        "rust", "ruby", "php", "swift", "kotlin", "scala", "r", "matlab", "sql", "html", "css", "bash", "shell"
    ],
    "frameworks": [
        "react", "react.js", "reactjs", "next.js", "nextjs", "vue", "vue.js", "angular", "fastapi", "flask", "django",
        "express", "node.js", "nodejs", "spring", "spring boot", "tailwind", "tailwindcss", "bootstrap", "redux", "graphql"
    ],
    "cloud_services": [
        "aws", "amazon web services", "azure", "gcp", "google cloud", "docker",
        "kubernetes", "k8s", "terraform", "serverless", "lambda", "cloudfront", "s3", "ec2", "ci/cd", "github actions", "jenkins"
    ],
    "databases": [
        "postgresql", "postgres", "mysql", "sqlite", "mongodb", "redis",
        "dynamodb", "elasticsearch", "pinecone", "chromadb", "faiss", "qdrant", "vector db"
    ],
    "ai_models_and_tools": [
        "langchain", "llama-index", "llamaindex", "openai", "gpt-4", "gemini",
        "claude", "huggingface", "pytorch", "tensorflow", "scikit-learn", "spacy",
        "transformers", "bert", "rag", "vector search"
    ],
}


class AnalyticsService:
    def analyze_resume_text(self, text: str) -> Dict[str, Any]:
        lower_text = text.lower()

        # 1. Extract Experience Years
        exp_matches = re.findall(r"(\d+)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*experience", lower_text)
        years_exp = max([int(m) for m in exp_matches]) if exp_matches else None

        if not years_exp:
            # Fallback: estimate from date ranges (e.g., 2019 - 2024, 2020-Present)
            current_year = datetime.datetime.now().year
            years = [int(y) for y in re.findall(r"\b(19\d\d|20\d\d)\b", text) if 1990 <= int(y) <= current_year]
            if years:
                min_y = min(years)
                max_y = max(years)
                diff = max_y - min_y
                if diff > 0:
                    years_exp = diff

        # Format experience display string
        if years_exp:
            exp_display = f"{years_exp}+ Years"
        else:
            exp_display = "1+ Years" if len(text) > 200 else "N/A"

        # 2. Extract Skills Breakdown by Category
        category_counts: Dict[str, List[str]] = {}
        total_skills_found = 0

        for cat, keywords in KEYWORD_CATEGORIES.items():
            found: List[str] = []
            for kw in keywords:
                if re.search(rf"\b{re.escape(kw)}\b", lower_text):
                    # Format skill display name nicely
                    display_name = kw.title() if len(kw) > 3 else kw.upper()
                    if display_name not in found:
                        found.append(display_name)
            category_counts[cat] = found
            total_skills_found += len(found)

        # 3. Detect Resume Sections using SectionDetector
        detector = SectionDetector()
        parsed_sections = detector.parse_sections(text)
        sections_detected = [s["section"] for s in parsed_sections if s.get("content", "").strip()]
        
        # Deduplicate while keeping order
        sections_detected = list(dict.fromkeys(sections_detected)) if sections_detected else ["General"]

        return {
            "years_of_experience": exp_display,
            "total_skills_count": total_skills_found,
            "sections_count": len(sections_detected),
            "sections": sections_detected,
            "skills_breakdown": category_counts,
            "chart_data": [
                {"name": "Languages", "count": len(category_counts.get("programming_languages", []))},
                {"name": "Frameworks", "count": len(category_counts.get("frameworks", []))},
                {"name": "Cloud/DevOps", "count": len(category_counts.get("cloud_services", []))},
                {"name": "Databases", "count": len(category_counts.get("databases", []))},
                {"name": "AI/ML Tools", "count": len(category_counts.get("ai_models_and_tools", []))},
            ]
        }

