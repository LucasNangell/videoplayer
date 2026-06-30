
try:
    with open('api_debug_9.log', 'r', encoding='utf-16') as f:
        content = f.read()
except UnicodeError:
    try:
        with open('api_debug_9.log', 'r', encoding='utf-8') as f:
            content = f.read()
    except UnicodeError:
        with open('api_debug_9.log', 'rb') as f:
            content = f.read().decode('latin1')

print("--- SEARCHING FOR ERRORS ---")
found = False
for line in content.splitlines():
    if '"err":' in line or "Error:" in line or "TypeError" in line:
        print(line)
        found = True

if not found:
    print("NOT FOUND")
print("--- END SEARCH ---")
