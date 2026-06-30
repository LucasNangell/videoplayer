
try:
    with open('api_debug_7.log', 'r', encoding='utf-16') as f:
        content = f.read()
except UnicodeError:
    try:
        with open('api_debug_7.log', 'r', encoding='utf-8') as f:
            content = f.read()
    except UnicodeError:
        with open('api_debug_7.log', 'rb') as f:
            content = f.read().decode('latin1')

print("--- END OF LOG (LAST 3000 chars) ---")
print(content[-3000:])
print("--- END ---")
