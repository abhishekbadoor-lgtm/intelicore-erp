from datetime import datetime, date, timezone
try:
    from zoneinfo import ZoneInfo
except ImportError:
    ZoneInfo = None

def get_company_now(timezone_str: str = "Asia/Kolkata") -> datetime:
    """Get the current time in the company's timezone with robust fallbacks."""
    if not timezone_str or timezone_str.upper() == "UTC":
        timezone_str = "Asia/Kolkata"
    
    if ZoneInfo:
        try:
            return datetime.now(ZoneInfo(timezone_str))
        except Exception:
            # Fallback if specific timezone key is not found
            pass
            
    # Ultimate fallback to local system time
    return datetime.now()

def get_company_today(timezone_str: str = "Asia/Kolkata") -> date:
    """Get the current date in the company's timezone."""
    return get_company_now(timezone_str).date()
