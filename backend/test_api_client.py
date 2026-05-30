import requests

BASE_URL = "http://127.0.0.1:8000/api/v1"

def test_create_client():
    payload = {
        "name": "Test Client " + str(requests.utils.quote("1")),
        "phone": "1234567890",
        "email": "test@example.com",
        "company": "Test Co"
    }
    response = requests.post(f"{BASE_URL}/clients/", json=payload)
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}")

if __name__ == "__main__":
    test_create_client()
