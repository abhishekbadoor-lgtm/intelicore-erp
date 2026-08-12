import requests

# We need a token for Appu
# Let's try to login first
login_url = "http://localhost:8000/api/auth/login"
login_data = {
    "email": "appu@gmail.com",
    "password": "password" # I assume the password is 'password' or similar
}

try:
    response = requests.post(login_url, json=login_data)
    if response.status_code != 200:
        print(f"Login failed: {response.status_code} {response.text}")
    else:
        token = response.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Try check-in
        checkin_url = "http://localhost:8000/api/employee/check-in"
        res = requests.post(checkin_url, headers=headers)
        print(f"Check-in status: {res.status_code}")
        print(f"Check-in response: {res.text}")
except Exception as e:
    print(f"Error: {e}")
