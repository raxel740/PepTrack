"""
Test Cycle Builder API - Tests CRUD operations for multi-compound cycle planning
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://dose-tracker-staging-1.preview.emergentagent.com')

class TestCyclesAPI:
    """Cycle Builder endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login and get auth token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "testuser@test.com",
            "password": "password123"
        })
        assert response.status_code == 200
        self.token = response.json()["access_token"]
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
        self.created_cycle_ids = []
        yield
        # Cleanup created cycles
        for cycle_id in self.created_cycle_ids:
            requests.delete(f"{BASE_URL}/api/cycles/{cycle_id}", headers=self.headers)
    
    def test_get_cycles_authenticated(self):
        """GET /api/cycles returns list when authenticated"""
        response = requests.get(f"{BASE_URL}/api/cycles", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"PASSED: GET /api/cycles returned {len(data)} cycles")
    
    def test_get_cycles_unauthenticated(self):
        """GET /api/cycles returns 403 without token"""
        response = requests.get(f"{BASE_URL}/api/cycles")
        assert response.status_code == 403
        print("PASSED: GET /api/cycles requires authentication")
    
    def test_create_cycle_with_single_compound(self):
        """POST /api/cycles creates cycle with single compound"""
        cycle_data = {
            "name": "TEST_Single Compound Cycle",
            "duration_weeks": 8,
            "start_date": "2026-02-01",
            "notes": "Test cycle with single compound",
            "compounds": [
                {
                    "compound_id": "test-id-1",
                    "compound_name": "Testosterone Enanthate",
                    "dose_amount": 200,
                    "dose_unit": "mg",
                    "frequency": "2x_weekly",
                    "concentration": 250,
                    "start_week": 1,
                    "end_week": 8
                }
            ]
        }
        response = requests.post(f"{BASE_URL}/api/cycles", headers=self.headers, json=cycle_data)
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        assert "id" in data
        assert data["name"] == "TEST_Single Compound Cycle"
        assert data["duration_weeks"] == 8
        assert data["start_date"] == "2026-02-01"
        assert data["notes"] == "Test cycle with single compound"
        assert data["is_active"] == True
        assert len(data["compounds"]) == 1
        
        # Verify compound data
        comp = data["compounds"][0]
        assert comp["compound_name"] == "Testosterone Enanthate"
        assert comp["dose_amount"] == 200
        assert comp["dose_unit"] == "mg"
        assert comp["frequency"] == "2x_weekly"
        assert comp["start_week"] == 1
        assert comp["end_week"] == 8
        
        self.created_cycle_ids.append(data["id"])
        print(f"PASSED: Created cycle with ID {data['id']}")
    
    def test_create_cycle_with_multiple_compounds(self):
        """POST /api/cycles creates cycle with multiple compounds (peptide + oil-based)"""
        cycle_data = {
            "name": "TEST_Multi Compound Blast",
            "duration_weeks": 12,
            "start_date": "2026-03-01",
            "notes": "Full stack cycle",
            "compounds": [
                {
                    "compound_id": "test-e-id",
                    "compound_name": "Testosterone Enanthate",
                    "dose_amount": 250,
                    "dose_unit": "mg",
                    "frequency": "2x_weekly",
                    "concentration": 250,
                    "start_week": 1,
                    "end_week": 12
                },
                {
                    "compound_id": "bpc-id",
                    "compound_name": "BPC-157",
                    "dose_amount": 500,
                    "dose_unit": "mcg",
                    "frequency": "daily",
                    "concentration": 2500,
                    "start_week": 1,
                    "end_week": 4
                },
                {
                    "compound_id": "tren-id",
                    "compound_name": "Trenbolone Acetate",
                    "dose_amount": 100,
                    "dose_unit": "mg",
                    "frequency": "eod",
                    "concentration": 100,
                    "start_week": 5,
                    "end_week": 12
                }
            ]
        }
        response = requests.post(f"{BASE_URL}/api/cycles", headers=self.headers, json=cycle_data)
        assert response.status_code == 200
        data = response.json()
        
        assert len(data["compounds"]) == 3
        assert data["name"] == "TEST_Multi Compound Blast"
        self.created_cycle_ids.append(data["id"])
        print(f"PASSED: Created multi-compound cycle with {len(data['compounds'])} compounds")
    
    def test_get_single_cycle(self):
        """GET /api/cycles/{id} returns specific cycle"""
        # First create a cycle
        cycle_data = {
            "name": "TEST_Get Single Cycle",
            "duration_weeks": 6,
            "start_date": "2026-04-01",
            "compounds": [
                {
                    "compound_id": "ipamorelin-id",
                    "compound_name": "Ipamorelin",
                    "dose_amount": 200,
                    "dose_unit": "mcg",
                    "frequency": "daily",
                    "concentration": 2000,
                    "start_week": 1,
                    "end_week": 6
                }
            ]
        }
        create_response = requests.post(f"{BASE_URL}/api/cycles", headers=self.headers, json=cycle_data)
        cycle_id = create_response.json()["id"]
        self.created_cycle_ids.append(cycle_id)
        
        # Get the cycle
        response = requests.get(f"{BASE_URL}/api/cycles/{cycle_id}", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        assert data["id"] == cycle_id
        assert data["name"] == "TEST_Get Single Cycle"
        print(f"PASSED: GET /api/cycles/{cycle_id} returned correct cycle")
    
    def test_get_nonexistent_cycle(self):
        """GET /api/cycles/{id} returns 404 for non-existent cycle"""
        response = requests.get(f"{BASE_URL}/api/cycles/nonexistent-id-12345", headers=self.headers)
        assert response.status_code == 404
        print("PASSED: GET non-existent cycle returns 404")
    
    def test_update_cycle(self):
        """PUT /api/cycles/{id} updates cycle"""
        # First create a cycle
        cycle_data = {
            "name": "TEST_Original Name",
            "duration_weeks": 8,
            "start_date": "2026-05-01",
            "compounds": [
                {
                    "compound_id": "test-c-id",
                    "compound_name": "Testosterone Cypionate",
                    "dose_amount": 150,
                    "dose_unit": "mg",
                    "frequency": "weekly",
                    "concentration": 200,
                    "start_week": 1,
                    "end_week": 8
                }
            ]
        }
        create_response = requests.post(f"{BASE_URL}/api/cycles", headers=self.headers, json=cycle_data)
        cycle_id = create_response.json()["id"]
        self.created_cycle_ids.append(cycle_id)
        
        # Update the cycle
        update_data = {
            "name": "TEST_Updated Name",
            "duration_weeks": 10,
            "is_active": False
        }
        response = requests.put(f"{BASE_URL}/api/cycles/{cycle_id}", headers=self.headers, json=update_data)
        assert response.status_code == 200
        data = response.json()
        
        assert data["name"] == "TEST_Updated Name"
        assert data["duration_weeks"] == 10
        assert data["is_active"] == False
        print(f"PASSED: Updated cycle {cycle_id}")
    
    def test_delete_cycle(self):
        """DELETE /api/cycles/{id} removes cycle"""
        # First create a cycle
        cycle_data = {
            "name": "TEST_To Be Deleted",
            "duration_weeks": 4,
            "start_date": "2026-06-01",
            "compounds": [
                {
                    "compound_id": "tb500-id",
                    "compound_name": "TB-500",
                    "dose_amount": 2500,
                    "dose_unit": "mcg",
                    "frequency": "2x_weekly",
                    "concentration": 5000,
                    "start_week": 1,
                    "end_week": 4
                }
            ]
        }
        create_response = requests.post(f"{BASE_URL}/api/cycles", headers=self.headers, json=cycle_data)
        cycle_id = create_response.json()["id"]
        
        # Delete the cycle
        response = requests.delete(f"{BASE_URL}/api/cycles/{cycle_id}", headers=self.headers)
        assert response.status_code == 200
        
        # Verify deletion
        get_response = requests.get(f"{BASE_URL}/api/cycles/{cycle_id}", headers=self.headers)
        assert get_response.status_code == 404
        print(f"PASSED: Deleted cycle {cycle_id} and verified 404 on GET")
    
    def test_delete_nonexistent_cycle(self):
        """DELETE /api/cycles/{id} returns 404 for non-existent cycle"""
        response = requests.delete(f"{BASE_URL}/api/cycles/nonexistent-delete-id", headers=self.headers)
        assert response.status_code == 404
        print("PASSED: DELETE non-existent cycle returns 404")
    
    def test_cycle_frequency_options(self):
        """Verify all frequency options work: daily, eod, e3d, 2x_weekly, weekly"""
        frequencies = ["daily", "eod", "e3d", "2x_weekly", "weekly"]
        
        for freq in frequencies:
            cycle_data = {
                "name": f"TEST_Freq {freq}",
                "duration_weeks": 4,
                "start_date": "2026-07-01",
                "compounds": [
                    {
                        "compound_id": f"test-{freq}",
                        "compound_name": "Test Compound",
                        "dose_amount": 100,
                        "dose_unit": "mg",
                        "frequency": freq,
                        "concentration": 100,
                        "start_week": 1,
                        "end_week": 4
                    }
                ]
            }
            response = requests.post(f"{BASE_URL}/api/cycles", headers=self.headers, json=cycle_data)
            assert response.status_code == 200
            data = response.json()
            assert data["compounds"][0]["frequency"] == freq
            self.created_cycle_ids.append(data["id"])
        
        print(f"PASSED: All frequency options ({', '.join(frequencies)}) work correctly")
    
    def test_cycle_with_staggered_compounds(self):
        """Test cycle where compounds have different start/end weeks"""
        cycle_data = {
            "name": "TEST_Staggered Compounds",
            "duration_weeks": 16,
            "start_date": "2026-01-01",
            "compounds": [
                {
                    "compound_id": "base-test",
                    "compound_name": "Testosterone Cypionate",
                    "dose_amount": 200,
                    "dose_unit": "mg",
                    "frequency": "2x_weekly",
                    "concentration": 200,
                    "start_week": 1,
                    "end_week": 16
                },
                {
                    "compound_id": "kickstart",
                    "compound_name": "Testosterone Propionate",
                    "dose_amount": 50,
                    "dose_unit": "mg",
                    "frequency": "eod",
                    "concentration": 100,
                    "start_week": 1,
                    "end_week": 4
                },
                {
                    "compound_id": "finisher",
                    "compound_name": "Trenbolone Acetate",
                    "dose_amount": 75,
                    "dose_unit": "mg",
                    "frequency": "eod",
                    "concentration": 100,
                    "start_week": 8,
                    "end_week": 16
                }
            ]
        }
        response = requests.post(f"{BASE_URL}/api/cycles", headers=self.headers, json=cycle_data)
        assert response.status_code == 200
        data = response.json()
        
        # Verify staggered weeks
        compounds = data["compounds"]
        assert compounds[0]["start_week"] == 1 and compounds[0]["end_week"] == 16
        assert compounds[1]["start_week"] == 1 and compounds[1]["end_week"] == 4
        assert compounds[2]["start_week"] == 8 and compounds[2]["end_week"] == 16
        
        self.created_cycle_ids.append(data["id"])
        print("PASSED: Staggered compound weeks saved correctly")

if __name__ == "__main__":
    pytest.main([__file__, "-v"])
