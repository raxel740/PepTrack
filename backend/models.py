"""PepTrack Pydantic Models - Extracted from server.py for better organization."""
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict
from datetime import datetime
import uuid


# ============== AUTH MODELS ==============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    display_name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserProfile(BaseModel):
    id: str
    email: str
    display_name: str
    bio: Optional[str] = ""
    avatar: Optional[str] = None
    profile_picture: Optional[str] = None
    total_doses_logged: int = 0
    longest_streak: int = 0
    current_streak: int = 0
    total_days_tracked: int = 0
    created_at: datetime
    show_peptides_to_friends: bool = True
    show_only_streak_data: bool = False
    appear_on_leaderboards: bool = True
    allow_motivations: bool = True
    friends_list_public: bool = False
    onboarding_completed: bool = False
    selected_peptides: List[str] = []
    interested_peptides: List[str] = []

class UserUpdate(BaseModel):
    display_name: Optional[str] = None
    bio: Optional[str] = None
    avatar: Optional[str] = None
    show_peptides_to_friends: Optional[bool] = None
    show_only_streak_data: Optional[bool] = None
    appear_on_leaderboards: Optional[bool] = None
    allow_motivations: Optional[bool] = None
    friends_list_public: Optional[bool] = None
    profile_picture: Optional[str] = None
    push_token: Optional[str] = None

class OnboardingData(BaseModel):
    selected_peptides: List[str] = []
    interested_peptides: List[str] = []

class ProfilePictureUpdate(BaseModel):
    profile_picture: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile


# ============== PEPTIDE MODELS ==============

class Peptide(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: str
    common_dose_range: str
    frequency: str
    timing: str
    half_life: str
    storage: str
    category: str
    notes: Optional[str] = None
    dose_unit: str = "mcg"
    typical_concentration: Optional[float] = None


# ============== PROTOCOL & DOSE MODELS ==============

class ProtocolPeptide(BaseModel):
    peptide_id: str
    peptide_name: str
    dose_mcg: float
    schedule_type: str
    custom_days: Optional[List[int]] = None
    reminder_time: Optional[str] = None
    reconstitution_ratio: Optional[float] = None

class Protocol(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    peptides: List[ProtocolPeptide]
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ProtocolCreate(BaseModel):
    name: str
    peptides: List[ProtocolPeptide]

class DoseLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    protocol_id: str
    peptide_id: str
    peptide_name: str
    dose_mcg: float
    logged_at: datetime = Field(default_factory=datetime.utcnow)
    scheduled_date: str
    photo_url: Optional[str] = None
    notes: Optional[str] = None
    vial_id: Optional[str] = None

class DoseLogCreate(BaseModel):
    protocol_id: str
    peptide_id: str
    peptide_name: str
    dose_mcg: float
    scheduled_date: Optional[str] = None
    photo_url: Optional[str] = None
    notes: Optional[str] = None
    vial_id: Optional[str] = None


# ============== SOCIAL MODELS ==============

class FriendRequest(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_user_id: str
    to_user_id: str
    status: str = "pending"
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Motivation(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_user_id: str
    from_user_name: str
    to_user_id: str
    message: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class MotivationCreate(BaseModel):
    to_user_id: str
    message: str

class FavoritePeptide(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    peptide_id: str
    created_at: datetime = Field(default_factory=datetime.utcnow)


# ============== VIAL INVENTORY MODELS ==============

class Vial(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    peptide_id: str
    peptide_name: str
    total_amount_mg: float
    remaining_amount_mg: float
    cost: Optional[float] = None
    purchase_date: Optional[datetime] = None
    expiry_date: Optional[datetime] = None
    reconstitution_ml: Optional[float] = None
    concentration_mcg_per_ml: Optional[float] = None
    notes: Optional[str] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

class VialCreate(BaseModel):
    peptide_id: str
    peptide_name: str
    total_amount_mg: float
    cost: Optional[float] = None
    purchase_date: Optional[str] = None
    expiry_date: Optional[str] = None
    reconstitution_ml: Optional[float] = None
    notes: Optional[str] = None

class VialUpdate(BaseModel):
    remaining_amount_mg: Optional[float] = None
    cost: Optional[float] = None
    expiry_date: Optional[str] = None
    reconstitution_ml: Optional[float] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


# ============== STACKING PRESETS MODELS ==============

class StackPeptide(BaseModel):
    peptide_id: str
    peptide_name: str
    dose_mcg: float
    frequency: str
    timing: Optional[str] = None

class Stack(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    description: Optional[str] = None
    peptides: List[StackPeptide]
    category: Optional[str] = None
    is_public: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)

class StackCreate(BaseModel):
    name: str
    description: Optional[str] = None
    peptides: List[StackPeptide]
    category: Optional[str] = None
    is_public: bool = False

class StackUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    peptides: Optional[List[StackPeptide]] = None
    category: Optional[str] = None
    is_public: Optional[bool] = None


# ============== COST TRACKING MODELS ==============

class CostSummary(BaseModel):
    total_spent: float
    monthly_average: float
    cost_per_dose_average: float
    by_peptide: Dict[str, float]
    by_month: Dict[str, float]
