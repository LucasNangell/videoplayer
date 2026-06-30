
import os
import sys

# Mocking the environment as it would be in the real execution
os.environ["MEDIA_ROOT"] = r"G:\Laboratorio\Equipamentos\Apogee Workflow\Videos Meeting"
MEDIA_ROOT = os.environ["MEDIA_ROOT"]
TRANSCRIPTS_DIR = os.path.join(MEDIA_ROOT, "Transcriptions")
if not os.path.exists(TRANSCRIPTS_DIR):
    print("Directory does not exist!")
else:
    try:
        with open("discovery_results_3.txt", "w", encoding="utf-8") as f:
            f.write(f"Checking for transcripts in: {TRANSCRIPTS_DIR}\n")
            files = [file for file in os.listdir(TRANSCRIPTS_DIR) if file.endswith('.txt')]
            f.write(f"Found {len(files)} .txt files\n")
            for file in files[:3]:
                f.write(f" - {file}\n")
        print("Done writing to discovery_results_3.txt")
    except Exception as e:
        print(f"Error listing directory: {e}")
