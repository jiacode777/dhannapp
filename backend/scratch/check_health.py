import urllib.request
import json

def check_url(url):
    try:
        with urllib.request.urlopen(url) as response:
            data = json.loads(response.read().decode())
            print(f"URL: {url}")
            print(f"Status: {response.status}")
            print(f"Response: {data}")
            return True
    except Exception as e:
        print(f"Error connecting to {url}: {e}")
        return False

if __name__ == "__main__":
    check_url("http://127.0.0.1:8000/health")
    check_url("http://127.0.0.1:8000/")
