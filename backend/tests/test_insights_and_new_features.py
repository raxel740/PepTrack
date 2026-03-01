"""
Test PepTrack new features: Insights API, model refactoring verification, and tracking endpoints
Tests: insights, side-effects, bloodwork, injection-sites, progress-photos
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://peptide-social-v1.preview.emergentagent.com')

class TestInsightsAndNewFeatures:
    """Test new features: Insights screen, model extraction, and tracking endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login and get auth token"""
        login_response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@test.com", "password": "password123"}
        )
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        self.token = login_response.json()["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
        self.user_id = login_response.json()["user"]["id"]
    
    # ============== HEALTH CHECK ==============
    
    def test_health_endpoint(self):
        """Test API health endpoint"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["database"] == "connected"
        print("PASS: Health endpoint returns healthy status")
    
    # ============== AUTH TESTS ==============
    
    def test_login_flow(self):
        """Test login with test credentials"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@test.com", "password": "password123"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == "testuser@test.com"
        print("PASS: Login flow working with testuser@test.com")
    
    # ============== INSIGHTS API TESTS ==============
    
    def test_get_insights(self):
        """Test GET /api/insights endpoint"""
        response = requests.get(f"{BASE_URL}/api/insights", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        # Should return insights array (may be empty for new user)
        assert "insights" in data
        assert isinstance(data["insights"], list)
        assert "generated_at" in data
        print(f"PASS: Insights endpoint returns {len(data['insights'])} insights")
    
    # ============== SIDE EFFECTS API TESTS ==============
    
    def test_get_side_effects(self):
        """Test GET /api/side-effects endpoint"""
        response = requests.get(f"{BASE_URL}/api/side-effects", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"PASS: Side effects endpoint returns {len(data)} entries")
    
    def test_create_side_effect(self):
        """Test POST /api/side-effects endpoint"""
        payload = {
            "peptide_name": "BPC-157",
            "effect_type": "nausea",
            "severity": 2,
            "description": "Mild nausea after injection"
        }
        response = requests.post(f"{BASE_URL}/api/side-effects", json=payload, headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert "success" in data and data["success"] == True
        print(f"PASS: Created side effect with id {data['id']}")
    
    # ============== BLOODWORK API TESTS ==============
    
    def test_get_bloodwork(self):
        """Test GET /api/bloodwork endpoint"""
        response = requests.get(f"{BASE_URL}/api/bloodwork", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"PASS: Bloodwork endpoint returns {len(data)} entries")
    
    def test_create_bloodwork(self):
        """Test POST /api/bloodwork endpoint"""
        payload = {
            "test_date": "2026-02-28",
            "lab_name": "Test Lab",
            "markers": [
                {"name": "IGF-1", "value": 250, "unit": "ng/mL", "reference_range": "100-300", "status": "normal"}
            ],
            "notes": "Routine blood test"
        }
        response = requests.post(f"{BASE_URL}/api/bloodwork", json=payload, headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert "success" in data and data["success"] == True
        print(f"PASS: Created bloodwork entry with id {data['id']}")
    
    # ============== INJECTION SITES API TESTS ==============
    
    def test_get_injection_sites(self):
        """Test GET /api/injection-sites endpoint"""
        response = requests.get(f"{BASE_URL}/api/injection-sites", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        # Should return sites with recommended sites
        assert "sites" in data or isinstance(data, list) or "recommended_site" in data
        print("PASS: Injection sites endpoint working")
    
    # ============== PROGRESS PHOTOS API TESTS ==============
    
    def test_get_progress_photos(self):
        """Test GET /api/progress-photos endpoint"""
        response = requests.get(f"{BASE_URL}/api/progress-photos", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        # API returns {"photos": [...]}
        assert "photos" in data
        assert isinstance(data["photos"], list)
        print(f"PASS: Progress photos endpoint returns {len(data['photos'])} photos")
    
    # ============== MODEL EXTRACTION VERIFICATION ==============
    
    def test_models_extraction_via_peptides(self):
        """Verify models are working via peptides endpoint (uses Peptide model)"""
        response = requests.get(f"{BASE_URL}/api/peptides", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        if len(data) > 0:
            peptide = data[0]
            assert "id" in peptide
            assert "name" in peptide
            assert "category" in peptide
        print(f"PASS: Models extraction verified - peptides endpoint returns {len(data)} peptides")
    
    def test_models_extraction_via_protocols(self):
        """Verify Protocol model working via protocols endpoint"""
        response = requests.get(f"{BASE_URL}/api/protocols", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"PASS: Protocol models working - {len(data)} protocols returned")
    
    def test_models_extraction_via_vials(self):
        """Verify Vial model working via vials endpoint"""
        response = requests.get(f"{BASE_URL}/api/vials", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"PASS: Vial models working - {len(data)} vials returned")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
