#!/usr/bin/env python3
"""
Backend API Testing for PepTrack - New Endpoints
Testing new onboarding, profile picture, and friends list features
"""

import requests
import json
import base64
import sys

# Backend URL from frontend .env
BACKEND_URL = "https://dose-tracker-staging-1.preview.emergentagent.com/api"

def test_new_endpoints():
    """Test the new backend API endpoints for PepTrack"""
    
    print("🧪 Testing NEW PepTrack Backend API Endpoints")
    print("=" * 50)
    
    # Test data
    test_user1 = {
        "email": "apitest@test.com",
        "password": "pass1234", 
        "display_name": "API Test"
    }
    
    test_user2 = {
        "email": "skip@test.com",
        "password": "pass1234",
        "display_name": "Skip User"
    }
    
    # Sample base64 image (minimal PNG)
    test_image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
    
    try:
        # ============== TEST 1: Register New Test User ==============
        print("1️⃣ Testing user registration...")
        
        response = requests.post(f"{BACKEND_URL}/auth/register", json=test_user1)
        
        if response.status_code != 200:
            print(f"❌ Registration failed: {response.status_code} - {response.text}")
            return False
        
        user_data = response.json()
        access_token = user_data["access_token"]
        user_id = user_data["user"]["id"]
        
        print(f"✅ User registered successfully - ID: {user_id}")
        print(f"✅ Access token received: {access_token[:20]}...")
        
        # Verify initial onboarding status
        if user_data["user"]["onboarding_completed"]:
            print("❌ New user should have onboarding_completed=false")
            return False
        print("✅ New user has onboarding_completed=false")
        
        # ============== TEST 2: Save Onboarding Data ==============
        print("\n2️⃣ Testing onboarding save...")
        
        onboarding_data = {
            "selected_peptides": ["bpc-157", "tb-500"],
            "interested_peptides": ["semaglutide"]
        }
        
        headers = {"Authorization": f"Bearer {access_token}"}
        response = requests.post(
            f"{BACKEND_URL}/auth/onboarding",
            json=onboarding_data,
            headers=headers
        )
        
        if response.status_code != 200:
            print(f"❌ Onboarding save failed: {response.status_code} - {response.text}")
            return False
        
        onboarding_result = response.json()
        
        # Verify onboarding completion
        if not onboarding_result["onboarding_completed"]:
            print("❌ Onboarding should be completed after save")
            return False
        
        if onboarding_result["selected_peptides"] != onboarding_data["selected_peptides"]:
            print("❌ Selected peptides not saved correctly")
            return False
        
        if onboarding_result["interested_peptides"] != onboarding_data["interested_peptides"]:
            print("❌ Interested peptides not saved correctly")
            return False
        
        print("✅ Onboarding saved successfully")
        print(f"✅ Selected peptides: {onboarding_result['selected_peptides']}")
        print(f"✅ Interested peptides: {onboarding_result['interested_peptides']}")
        print(f"✅ Onboarding completed: {onboarding_result['onboarding_completed']}")
        
        # ============== TEST 3: Profile Picture Upload ==============
        print("\n3️⃣ Testing profile picture upload...")
        
        picture_data = {"profile_picture": test_image}
        response = requests.put(
            f"{BACKEND_URL}/auth/profile-picture",
            json=picture_data,
            headers=headers
        )
        
        if response.status_code != 200:
            print(f"❌ Profile picture upload failed: {response.status_code} - {response.text}")
            return False
        
        picture_result = response.json()
        
        if not picture_result.get("profile_picture"):
            print("❌ Profile picture not set in response")
            return False
        
        print("✅ Profile picture uploaded successfully")
        print(f"✅ Profile picture set: {picture_result['profile_picture'][:50]}...")
        
        # ============== TEST 4: Profile Picture Deletion ==============
        print("\n4️⃣ Testing profile picture deletion...")
        
        response = requests.delete(
            f"{BACKEND_URL}/auth/profile-picture",
            headers=headers
        )
        
        if response.status_code != 200:
            print(f"❌ Profile picture deletion failed: {response.status_code} - {response.text}")
            return False
        
        delete_result = response.json()
        if not delete_result.get("success"):
            print("❌ Profile picture deletion did not return success")
            return False
        
        print("✅ Profile picture deleted successfully")
        
        # ============== TEST 5: Friends List API ==============
        print("\n5️⃣ Testing friends list API...")
        
        response = requests.get(
            f"{BACKEND_URL}/users/{user_id}/friends",
            headers=headers
        )
        
        if response.status_code != 200:
            print(f"❌ Friends list failed: {response.status_code} - {response.text}")
            return False
        
        friends_result = response.json()
        
        # Verify structure
        expected_keys = ["friends", "is_private", "count"]
        for key in expected_keys:
            if key not in friends_result:
                print(f"❌ Missing key '{key}' in friends response")
                return False
        
        # New user should have empty friends list
        if friends_result["count"] != 0:
            print(f"❌ New user should have 0 friends, got {friends_result['count']}")
            return False
        
        if friends_result["friends"] != []:
            print("❌ New user should have empty friends array")
            return False
        
        if friends_result["is_private"] != False:
            print("❌ Friends list should not be private by default")
            return False
        
        print("✅ Friends list API working correctly")
        print(f"✅ Friends count: {friends_result['count']}")
        print(f"✅ Is private: {friends_result['is_private']}")
        
        # ============== TEST 6: Profile Update with New Fields ==============
        print("\n6️⃣ Testing profile update with new fields...")
        
        profile_updates = {
            "friends_list_public": True,
            "bio": "Test bio for API testing"
        }
        
        response = requests.put(
            f"{BACKEND_URL}/auth/profile",
            json=profile_updates,
            headers=headers
        )
        
        if response.status_code != 200:
            print(f"❌ Profile update failed: {response.status_code} - {response.text}")
            return False
        
        profile_result = response.json()
        
        if not profile_result.get("friends_list_public"):
            print("❌ friends_list_public not updated correctly")
            return False
        
        if profile_result.get("bio") != "Test bio for API testing":
            print(f"❌ bio not updated correctly, got: {profile_result.get('bio')}")
            return False
        
        print("✅ Profile updated successfully")
        print(f"✅ Friends list public: {profile_result['friends_list_public']}")
        print(f"✅ Bio: {profile_result['bio']}")
        
        # ============== TEST 7: Verify via GET /auth/me ==============
        print("\n7️⃣ Verifying profile changes via GET /auth/me...")
        
        response = requests.get(f"{BACKEND_URL}/auth/me", headers=headers)
        
        if response.status_code != 200:
            print(f"❌ Get current user failed: {response.status_code} - {response.text}")
            return False
        
        me_result = response.json()
        
        if not me_result.get("friends_list_public"):
            print("❌ friends_list_public not persisted in /auth/me")
            return False
        
        if me_result.get("bio") != "Test bio for API testing":
            print(f"❌ bio not persisted in /auth/me, got: {me_result.get('bio')}")
            return False
        
        print("✅ Profile changes verified via GET /auth/me")
        
        # ============== TEST 8: Skip Onboarding (New User) ==============
        print("\n8️⃣ Testing skip onboarding with new user...")
        
        # Register second user
        response = requests.post(f"{BACKEND_URL}/auth/register", json=test_user2)
        
        if response.status_code != 200:
            print(f"❌ Second user registration failed: {response.status_code} - {response.text}")
            return False
        
        user2_data = response.json()
        user2_token = user2_data["access_token"]
        
        print(f"✅ Second user registered: {user2_data['user']['display_name']}")
        
        # Skip onboarding
        headers2 = {"Authorization": f"Bearer {user2_token}"}
        response = requests.post(f"{BACKEND_URL}/auth/skip-onboarding", headers=headers2)
        
        if response.status_code != 200:
            print(f"❌ Skip onboarding failed: {response.status_code} - {response.text}")
            return False
        
        skip_result = response.json()
        
        if not skip_result["onboarding_completed"]:
            print("❌ Onboarding should be completed after skip")
            return False
        
        print("✅ Onboarding skipped successfully")
        print(f"✅ Onboarding completed: {skip_result['onboarding_completed']}")
        
        print("\n🎉 ALL NEW ENDPOINT TESTS PASSED!")
        return True
        
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to backend server")
        print(f"Backend URL: {BACKEND_URL}")
        return False
    except Exception as e:
        print(f"❌ Test error: {str(e)}")
        return False

if __name__ == "__main__":
    success = test_new_endpoints()
    sys.exit(0 if success else 1)