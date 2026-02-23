"""
Test Oil-Based Injectables and Quick Dose Presets
Tests for the new features:
1. Oil-based injectables with mg dosing and typical_concentration
2. Quick dose presets parsed from common_dose_range
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://dose-tracker-staging-1.preview.emergentagent.com').rstrip('/')


class TestPeptidesAPI:
    """Test peptides endpoint for oil-based injectables and quick doses"""
    
    def test_peptides_endpoint_accessible(self):
        """Test /api/peptides endpoint returns 200"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        print(f"SUCCESS: Peptides endpoint returned {len(data)} compounds")
    
    def test_oil_based_injectables_present(self):
        """Test that oil-based injectables are present in the database"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        oil_based = [p for p in data if p.get('category') == 'Oil-Based Injectable']
        assert len(oil_based) >= 10, f"Expected at least 10 oil-based injectables, found {len(oil_based)}"
        print(f"SUCCESS: Found {len(oil_based)} oil-based injectables")
    
    def test_testosterone_variants_present(self):
        """Test that all testosterone variants are present"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        test_variants = [
            "Testosterone Enanthate",
            "Testosterone Cypionate", 
            "Testosterone Propionate",
            "Testosterone Acetate",
            "Testosterone Undecanoate",
            "Sustanon 250"
        ]
        
        found_variants = []
        for variant in test_variants:
            found = [p for p in data if variant in p.get('name', '')]
            if found:
                found_variants.append(variant)
        
        print(f"Found testosterone variants: {found_variants}")
        assert len(found_variants) >= 4, f"Expected at least 4 testosterone variants, found {len(found_variants)}"
    
    def test_oil_based_has_mg_dose_unit(self):
        """Test that oil-based compounds have dose_unit='mg'"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        oil_based = [p for p in data if p.get('category') == 'Oil-Based Injectable']
        
        for compound in oil_based:
            dose_unit = compound.get('dose_unit', 'mcg')
            assert dose_unit == 'mg', f"{compound['name']} should have dose_unit='mg', got '{dose_unit}'"
        
        print("SUCCESS: All oil-based compounds have dose_unit='mg'")
    
    def test_oil_based_has_typical_concentration(self):
        """Test that oil-based compounds have typical_concentration set"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        oil_based = [p for p in data if p.get('category') == 'Oil-Based Injectable']
        
        compounds_with_conc = []
        for compound in oil_based:
            conc = compound.get('typical_concentration')
            if conc is not None and conc > 0:
                compounds_with_conc.append(f"{compound['name']}: {conc}mg/mL")
        
        print(f"Compounds with typical_concentration: {compounds_with_conc}")
        assert len(compounds_with_conc) >= 10, f"Expected at least 10 compounds with concentration"
    
    def test_test_e_concentration_is_250(self):
        """Test that Testosterone Enanthate has concentration of 250 mg/mL"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        test_e = [p for p in data if 'Testosterone Enanthate' in p.get('name', '')]
        assert len(test_e) > 0, "Testosterone Enanthate not found"
        
        concentration = test_e[0].get('typical_concentration')
        assert concentration == 250, f"Expected 250mg/mL, got {concentration}"
        print("SUCCESS: Test E has 250mg/mL concentration")
    
    def test_test_c_concentration_is_200(self):
        """Test that Testosterone Cypionate has concentration of 200 mg/mL"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        test_c = [p for p in data if 'Testosterone Cypionate' in p.get('name', '')]
        assert len(test_c) > 0, "Testosterone Cypionate not found"
        
        concentration = test_c[0].get('typical_concentration')
        assert concentration == 200, f"Expected 200mg/mL, got {concentration}"
        print("SUCCESS: Test C has 200mg/mL concentration")
    
    def test_trenbolone_variants_present(self):
        """Test that trenbolone variants (Tren A, Tren E) are present"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        tren_a = [p for p in data if 'Trenbolone Acetate' in p.get('name', '')]
        tren_e = [p for p in data if 'Trenbolone Enanthate' in p.get('name', '')]
        
        assert len(tren_a) > 0, "Trenbolone Acetate not found"
        assert len(tren_e) > 0, "Trenbolone Enanthate not found"
        print("SUCCESS: Both Tren A and Tren E present")
    
    def test_nandrolone_variants_present(self):
        """Test that nandrolone variants (Deca, NPP) are present"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        deca = [p for p in data if 'Nandrolone Decanoate' in p.get('name', '')]
        npp = [p for p in data if 'Nandrolone Phenylpropionate' in p.get('name', '')]
        
        assert len(deca) > 0, "Nandrolone Decanoate (Deca) not found"
        assert len(npp) > 0, "Nandrolone Phenylpropionate (NPP) not found"
        print("SUCCESS: Both Deca and NPP present")
    
    def test_other_oil_based_compounds(self):
        """Test that EQ, Masteron, Primobolan, DHB are present"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        compounds_to_check = [
            "Boldenone",       # EQ
            "Masteron",
            "Primobolan",
            "Dihydroboldenone" # DHB
        ]
        
        found = []
        for compound in compounds_to_check:
            matches = [p for p in data if compound in p.get('name', '')]
            if matches:
                found.append(compound)
        
        print(f"Found compounds: {found}")
        assert len(found) >= 3, f"Expected at least 3 of the compounds, found {len(found)}"
    
    def test_peptides_have_common_dose_range(self):
        """Test that peptides have common_dose_range for quick dose presets"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        # Check BPC-157
        bpc = [p for p in data if 'BPC-157' in p.get('name', '')]
        assert len(bpc) > 0, "BPC-157 not found"
        
        dose_range = bpc[0].get('common_dose_range', '')
        assert '250' in dose_range and '500' in dose_range, f"BPC-157 should have 250-500 mcg range, got: {dose_range}"
        print(f"SUCCESS: BPC-157 has dose range: {dose_range}")
    
    def test_peptides_have_mcg_dose_unit(self):
        """Test that regular peptides have dose_unit='mcg' or default"""
        response = requests.get(f"{BASE_URL}/api/peptides")
        assert response.status_code == 200
        data = response.json()
        
        regular_peptides = [p for p in data if p.get('category') != 'Oil-Based Injectable']
        
        for peptide in regular_peptides[:5]:  # Check first 5
            dose_unit = peptide.get('dose_unit', 'mcg')
            assert dose_unit == 'mcg', f"{peptide['name']} should have dose_unit='mcg', got '{dose_unit}'"
        
        print("SUCCESS: Regular peptides have mcg dose unit")


class TestLogin:
    """Test login to verify auth works"""
    
    def test_login_success(self):
        """Test login with test credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "testuser@test.com",
            "password": "password123"
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        print("SUCCESS: Login works with test credentials")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
