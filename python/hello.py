from datetime import datetime, timezone

print("Hello ASL!")
print(datetime.now(timezone.utc).date().isoformat())
