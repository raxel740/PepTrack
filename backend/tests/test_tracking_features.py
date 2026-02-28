"""
Tests for PepTrack Tracking Features:
- Side Effects API
- Blood Work API
- Injection Sites API
- Progress Photos API
"""

import pytest
import requests
import os
import uuid
from datetime import datetime

# Get the base URL from environment
BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', os.environ.get('REACT_APP_BACKEND_URL', '')).rstrip('/')
if not BASE_URL:
    # Fallback for testing
    BASE_URL = 'https://stack-sync-2.preview.emergentagent.com'


class TestSetup:
    """Get authentication token for tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Login and get token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@test.com", "password": "password123"},
            timeout=30
        )
        if response.status_code != 200:
            pytest.skip(f"Login failed with status {response.status_code}: {response.text}")
        return response.json()["access_token"]
    
    @pytest.fixture(scope="class")
    def auth_headers(self, auth_token):
        """Create auth headers"""
        return {"Authorization": f"Bearer {auth_token}", "Content-Type": "application/json"}


class TestSideEffectsAPI(TestSetup):
    """Side Effects API Tests"""
    
    def test_get_side_effect_types(self, auth_headers):
        """Test GET /api/side-effects/types - returns list of side effect types"""
        response = requests.get(
            f"{BASE_URL}/api/side-effects/types",
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "types" in data, "Response should contain 'types' key"
        assert isinstance(data["types"], list), "Types should be a list"
        assert len(data["types"]) > 0, "Should have at least one side effect type"
        print(f"Found {len(data['types'])} side effect types: {data['types'][:5]}...")
    
    def test_create_side_effect(self, auth_headers):
        """Test POST /api/side-effects - creates a side effect entry"""
        payload = {
            "effect_type": "Nausea",
            "severity": 2,
            "description": "TEST_Mild nausea after injection",
            "peptide_name": "BPC-157"
        }
        response = requests.post(
            f"{BASE_URL}/api/side-effects",
            json=payload,
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "id" in data, "Response should contain 'id'"
        assert data["effect_type"] == payload["effect_type"], "Effect type should match"
        assert data["severity"] == payload["severity"], "Severity should match"
        print(f"Created side effect with ID: {data['id']}")
        return data["id"]
    
    def test_get_side_effects_list(self, auth_headers):
        """Test GET /api/side-effects - returns list of side effects"""
        response = requests.get(
            f"{BASE_URL}/api/side-effects",
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Found {len(data)} side effects")
    
    def test_side_effects_crud_flow(self, auth_headers):
        """Full CRUD test for side effects"""
        # CREATE
        create_payload = {
            "effect_type": "Headache",
            "severity": 3,
            "description": "TEST_Headache for CRUD test",
            "peptide_name": "TB-500"
        }
        create_resp = requests.post(
            f"{BASE_URL}/api/side-effects",
            json=create_payload,
            headers=auth_headers,
            timeout=30
        )
        assert create_resp.status_code == 200, f"Create failed: {create_resp.text}"
        effect_id = create_resp.json()["id"]
        print(f"Created side effect: {effect_id}")
        
        # GET - verify it exists
        get_resp = requests.get(
            f"{BASE_URL}/api/side-effects",
            headers=auth_headers,
            timeout=30
        )
        assert get_resp.status_code == 200
        effects = get_resp.json()
        effect_ids = [e["id"] for e in effects]
        assert effect_id in effect_ids, "Created effect should be in list"
        print(f"Verified effect exists in list")
        
        # UPDATE - mark as resolved
        update_resp = requests.put(
            f"{BASE_URL}/api/side-effects/{effect_id}",
            json={"resolved": True},
            headers=auth_headers,
            timeout=30
        )
        assert update_resp.status_code == 200, f"Update failed: {update_resp.text}"
        assert update_resp.json()["resolved"] == True, "Effect should be resolved"
        print(f"Updated effect - marked as resolved")
        
        # DELETE
        delete_resp = requests.delete(
            f"{BASE_URL}/api/side-effects/{effect_id}",
            headers=auth_headers,
            timeout=30
        )
        assert delete_resp.status_code == 200, f"Delete failed: {delete_resp.text}"
        print(f"Deleted side effect: {effect_id}")


class TestBloodWorkAPI(TestSetup):
    """Blood Work API Tests"""
    
    def test_get_bloodwork_markers(self, auth_headers):
        """Test GET /api/bloodwork/markers - returns list of markers"""
        response = requests.get(
            f"{BASE_URL}/api/bloodwork/markers",
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "markers" in data, "Response should contain 'markers' key"
        assert isinstance(data["markers"], list), "Markers should be a list"
        assert len(data["markers"]) > 0, "Should have at least one marker"
        # Verify marker structure
        marker = data["markers"][0]
        assert "name" in marker, "Marker should have name"
        assert "unit" in marker, "Marker should have unit"
        print(f"Found {len(data['markers'])} bloodwork markers")
    
    def test_create_bloodwork_entry(self, auth_headers):
        """Test POST /api/bloodwork - creates a blood work entry"""
        payload = {
            "test_date": datetime.utcnow().strftime("%Y-%m-%d"),
            "lab_name": "TEST_Lab",
            "markers": [
                {"name": "Testosterone", "value": 650.0, "unit": "ng/dL", "reference_range": "300-1000"},
                {"name": "IGF-1", "value": 250.0, "unit": "ng/mL", "reference_range": "100-400"}
            ],
            "notes": "TEST_Blood work entry for automated testing"
        }
        response = requests.post(
            f"{BASE_URL}/api/bloodwork",
            json=payload,
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "id" in data, "Response should contain 'id'"
        assert data["lab_name"] == payload["lab_name"], "Lab name should match"
        assert len(data["markers"]) == 2, "Should have 2 markers"
        print(f"Created blood work with ID: {data['id']}")
        return data["id"]
    
    def test_get_bloodwork_list(self, auth_headers):
        """Test GET /api/bloodwork - returns list of blood work entries"""
        response = requests.get(
            f"{BASE_URL}/api/bloodwork",
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Found {len(data)} blood work entries")
    
    def test_bloodwork_crud_flow(self, auth_headers):
        """Full CRUD test for blood work"""
        # CREATE
        create_payload = {
            "test_date": datetime.utcnow().strftime("%Y-%m-%d"),
            "lab_name": "TEST_CRUD_Lab",
            "markers": [
                {"name": "Hemoglobin", "value": 15.2, "unit": "g/dL", "reference_range": "13.5-17.5"}
            ],
            "notes": "TEST_CRUD blood work"
        }
        create_resp = requests.post(
            f"{BASE_URL}/api/bloodwork",
            json=create_payload,
            headers=auth_headers,
            timeout=30
        )
        assert create_resp.status_code == 200, f"Create failed: {create_resp.text}"
        bw_id = create_resp.json()["id"]
        print(f"Created blood work: {bw_id}")
        
        # GET single
        get_resp = requests.get(
            f"{BASE_URL}/api/bloodwork/{bw_id}",
            headers=auth_headers,
            timeout=30
        )
        assert get_resp.status_code == 200, f"Get detail failed: {get_resp.text}"
        assert get_resp.json()["lab_name"] == "TEST_CRUD_Lab"
        print(f"Verified blood work exists")
        
        # DELETE
        delete_resp = requests.delete(
            f"{BASE_URL}/api/bloodwork/{bw_id}",
            headers=auth_headers,
            timeout=30
        )
        assert delete_resp.status_code == 200, f"Delete failed: {delete_resp.text}"
        print(f"Deleted blood work: {bw_id}")


class TestInjectionSitesAPI(TestSetup):
    """Injection Sites API Tests"""
    
    def test_get_injection_sites(self, auth_headers):
        """Test GET /api/injection-sites - returns list of injection sites with recommendations"""
        response = requests.get(
            f"{BASE_URL}/api/injection-sites",
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "sites" in data, "Response should contain 'sites' key"
        assert isinstance(data["sites"], list), "Sites should be a list"
        assert len(data["sites"]) > 0, "Should have at least one injection site"
        # Check site structure
        site = data["sites"][0]
        assert "site_name" in site, "Site should have site_name"
        assert "body_area" in site, "Site should have body_area"
        print(f"Found {len(data['sites'])} injection sites")
        if "recommended_site" in data:
            print(f"Recommended site: {data['recommended_site']}")
    
    def test_log_injection_site(self, auth_headers):
        """Test POST /api/injection-sites/log - creates injection log"""
        payload = {
            "peptide_name": "TEST_BPC-157",
            "site_name": "Left Deltoid",
            "body_area": "arm",
            "notes": "TEST_Automated test injection log"
        }
        response = requests.post(
            f"{BASE_URL}/api/injection-sites/log",
            json=payload,
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "id" in data, "Response should contain 'id'"
        print(f"Created injection log with ID: {data['id']}")
    
    def test_get_injection_history(self, auth_headers):
        """Test GET /api/injection-sites/history - returns injection history"""
        response = requests.get(
            f"{BASE_URL}/api/injection-sites/history?limit=20",
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"Found {len(data)} injection logs in history")


class TestProgressPhotosAPI(TestSetup):
    """Progress Photos API Tests"""
    
    def test_get_progress_photos(self, auth_headers):
        """Test GET /api/progress-photos - returns list of progress photos"""
        response = requests.get(
            f"{BASE_URL}/api/progress-photos?limit=50",
            headers=auth_headers,
            timeout=30
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "photos" in data, "Response should contain 'photos' key"
        assert isinstance(data["photos"], list), "Photos should be a list"
        print(f"Found {len(data['photos'])} progress photos")


class TestLoginAPI:
    """Test login functionality separately"""
    
    def test_login_with_valid_credentials(self):
        """Test login with testuser@test.com"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@test.com", "password": "password123"},
            timeout=30
        )
        assert response.status_code == 200, f"Login failed: {response.status_code}: {response.text}"
        data = response.json()
        assert "access_token" in data, "Should return access_token"
        assert "user" in data, "Should return user object"
        print(f"Login successful for user: {data['user']['display_name']}")
    
    def test_login_with_invalid_credentials(self):
        """Test login with wrong credentials"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "wrong@test.com", "password": "wrongpassword"},
            timeout=30
        )
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("Login correctly rejected invalid credentials")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
