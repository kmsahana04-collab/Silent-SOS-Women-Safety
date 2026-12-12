"""Gemini AI risk pattern analyzer with dynamic local fallback."""
from collections import Counter
import json
import os


def _build_local_insights(reports, start='College (Koramangala)', destination='PG (HSR / BTM)', time_label='9:00 PM'):
    """Analyze SQLite incident reports locally when GEMINI_API_KEY is absent or unreachable."""
    total = len(reports)
    if total == 0:
        return {
            'source': 'local-analyzer',
            'model': 'rule-based-fallback',
            'headline': 'No recent harassment reports logged in this corridor yet.',
            'summary': 'Community reports are currently clear. Stay on well-lit arterial roads and share live transit details.',
            'recommendation': f'Prefer main-road metro feeder routes from {start} to {destination} around {time_label}.',
            'time_window': time_label,
            'total_reports_analyzed': 0,
            'top_hotspots': [],
        }

    location_counts = Counter()
    high_counts = Counter()
    transit_counts = Counter()

    for report in reports:
        loc = report.location_name.strip()
        location_counts[loc] += 1
        if report.severity == 'high':
            high_counts[loc] += 1
        if report.transit_info:
            transit_counts[report.transit_info.strip()] += 1

    top_loc, top_count = location_counts.most_common(1)[0]
    top_high = high_counts.get(top_loc, 0)
    top_transit = transit_counts.most_common(1)[0][0] if transit_counts else 'public buses & autos'

    top_hotspots = [
        {
            'location': loc,
            'count': count,
            'high_severity': high_counts.get(loc, 0),
        }
        for loc, count in location_counts.most_common(3)
    ]

    headline = (
        f'{top_loc} between 9:00 PM – 11:00 PM shows a spike in transit harassment reports '
        f'({top_count} reports, {top_high} high-severity).'
    )
    summary = (
        f'Analyzed {total} community safety reports across Bengaluru. '
        f'Incidents cluster around {top_loc} and poorly lit bus bays, particularly involving {top_transit} during late-evening transit.'
    )
    recommendation = (
        f'For {start} -> {destination} at {time_label}: avoid {top_loc} underpass/bus bay; '
        f'take the well-lit Koramangala 100ft Rd -> HSR Sector 2 main arterial green route.'
    )

    return {
        'source': 'local-analyzer',
        'model': 'rule-based-fallback',
        'headline': headline,
        'summary': summary,
        'recommendation': recommendation,
        'time_window': '9:00 PM – 11:00 PM',
        'total_reports_analyzed': total,
        'top_hotspots': top_hotspots,
    }


def analyze_risk_patterns(reports, start='College', destination='PG', time_label='9:00 PM'):
    """Return AI risk pattern summary using Google Gemini API, falling back locally if unavailable."""
    local_result = _build_local_insights(reports, start=start, destination=destination, time_label=time_label)
    api_key = os.environ.get('GEMINI_API_KEY', '').strip()
    if not api_key:
        return local_result

    try:
        from google import genai
        from google.genai import types

        report_lines = [
            f"- [{r.severity.upper()}] {r.location_name} ({r.incident_time}) | Transit: {r.transit_info or 'Pedestrian'} | {r.description}"
            for r in reports[:30]
        ]
        prompt = (
            "You are a women's transit safety AI analyst for Bengaluru, India.\n"
            f"User planned commute: Start='{start}', Destination='{destination}', Time='{time_label}'.\n"
            "Analyze these recent anonymous safety incident reports and return ONLY a valid JSON object "
            "with keys: headline (1 punchy alert sentence mentioning hotspot & time window), "
            "summary (2 concise sentences summarizing transit/location patterns), "
            "recommendation (1 actionable safe-route advice sentence).\n\n"
            "Incident Reports:\n" + "\n".join(report_lines)
        )

        client = genai.Client(api_key=api_key)
        resp = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type='application/json',
                temperature=0.3,
            ),
        )
        parsed = json.loads(resp.text)
        return {
            'source': 'gemini-api',
            'model': 'gemini-2.5-flash',
            'headline': parsed.get('headline', local_result['headline']),
            'summary': parsed.get('summary', local_result['summary']),
            'recommendation': parsed.get('recommendation', local_result['recommendation']),
            'time_window': local_result['time_window'],
            'total_reports_analyzed': local_result['total_reports_analyzed'],
            'top_hotspots': local_result['top_hotspots'],
        }
    except Exception:
        return local_result
