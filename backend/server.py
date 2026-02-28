from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import bcrypt
import jwt
import httpx

# Import models from separate file
from models import (
    UserCreate, UserLogin, UserProfile, UserUpdate, OnboardingData,
    ProfilePictureUpdate, TokenResponse, Peptide, ProtocolPeptide,
    Protocol, ProtocolCreate, DoseLog, DoseLogCreate, FriendRequest,
    Motivation, MotivationCreate, FavoritePeptide, Vial, VialCreate,
    VialUpdate, StackPeptide, Stack, StackCreate, StackUpdate, CostSummary,
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'peptrack_db')]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'peptrack-secret-key-2025')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 168  # 7 days

# Create the main app
app = FastAPI(title="PepTrack API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ============== MODELS ==============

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
    # Privacy settings
    show_peptides_to_friends: bool = True
    show_only_streak_data: bool = False
    appear_on_leaderboards: bool = True
    allow_motivations: bool = True
    friends_list_public: bool = False
    # Onboarding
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
    push_token: Optional[str] = None  # Expo push token for notifications

class OnboardingData(BaseModel):
    selected_peptides: List[str] = []  # peptide IDs currently using
    interested_peptides: List[str] = []  # peptide IDs interested in

class ProfilePictureUpdate(BaseModel):
    profile_picture: str  # base64 encoded image

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile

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

class ProtocolPeptide(BaseModel):
    peptide_id: str
    peptide_name: str
    dose_mcg: float
    schedule_type: str  # daily, eod, 5on2off, weekly, custom
    custom_days: Optional[List[int]] = None  # 0-6 for custom schedule
    reminder_time: Optional[str] = None  # HH:MM format
    reconstitution_ratio: Optional[float] = None  # mcg per 0.01mL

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
    scheduled_date: str  # YYYY-MM-DD
    photo_url: Optional[str] = None  # Photo of injection site
    notes: Optional[str] = None
    vial_id: Optional[str] = None  # Link to inventory vial

class DoseLogCreate(BaseModel):
    protocol_id: str
    peptide_id: str
    peptide_name: str
    dose_mcg: float
    scheduled_date: Optional[str] = None
    photo_url: Optional[str] = None
    notes: Optional[str] = None
    vial_id: Optional[str] = None

class FriendRequest(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_user_id: str
    to_user_id: str
    status: str = "pending"  # pending, accepted, declined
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
    total_amount_mg: float  # Total mg in vial
    remaining_amount_mg: float  # Remaining mg
    cost: Optional[float] = None  # Cost in user's currency
    purchase_date: Optional[datetime] = None
    expiry_date: Optional[datetime] = None
    reconstitution_ml: Optional[float] = None  # mL of BAC water added
    concentration_mcg_per_ml: Optional[float] = None  # Calculated concentration
    notes: Optional[str] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

class VialCreate(BaseModel):
    peptide_id: str
    peptide_name: str
    total_amount_mg: float
    cost: Optional[float] = None
    purchase_date: Optional[str] = None  # ISO date string
    expiry_date: Optional[str] = None  # ISO date string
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
    frequency: str  # daily, eod, weekly, etc.
    timing: Optional[str] = None

class Stack(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    description: Optional[str] = None
    peptides: List[StackPeptide]
    category: Optional[str] = None  # healing, growth, metabolic, etc.
    is_public: bool = False  # Allow sharing with community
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

# ============== HELPER FUNCTIONS ==============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def user_to_profile(user: dict) -> UserProfile:
    return UserProfile(
        id=user["id"],
        email=user["email"],
        display_name=user["display_name"],
        bio=user.get("bio", ""),
        avatar=user.get("avatar"),
        profile_picture=user.get("profile_picture"),
        total_doses_logged=user.get("total_doses_logged", 0),
        longest_streak=user.get("longest_streak", 0),
        current_streak=user.get("current_streak", 0),
        total_days_tracked=user.get("total_days_tracked", 0),
        created_at=user["created_at"],
        show_peptides_to_friends=user.get("show_peptides_to_friends", True),
        show_only_streak_data=user.get("show_only_streak_data", False),
        appear_on_leaderboards=user.get("appear_on_leaderboards", True),
        allow_motivations=user.get("allow_motivations", True),
        friends_list_public=user.get("friends_list_public", False),
        onboarding_completed=user.get("onboarding_completed", False),
        selected_peptides=user.get("selected_peptides", []),
        interested_peptides=user.get("interested_peptides", []),
    )

# ============== PUSH NOTIFICATION HELPER ==============

async def send_expo_push_notification(push_token: str, title: str, body: str, data: dict = None):
    """Send a push notification via Expo's push notification service"""
    if not push_token or not push_token.startswith("ExponentPushToken"):
        logger.info(f"Invalid or missing push token: {push_token}")
        return False
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://exp.host/--/api/v2/push/send",
                json={
                    "to": push_token,
                    "sound": "default",
                    "title": title,
                    "body": body,
                    "data": data or {},
                    "priority": "high",
                },
                headers={"Content-Type": "application/json"},
                timeout=10.0
            )
            if response.status_code == 200:
                logger.info(f"Push notification sent successfully to {push_token[:20]}...")
                return True
            else:
                logger.error(f"Push notification failed: {response.text}")
                return False
    except Exception as e:
        logger.error(f"Error sending push notification: {e}")
        return False

# ============== AUTH ROUTES ==============

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if email exists
    existing = await db.users.find_one({"email": user_data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": user_data.email.lower(),
        "password_hash": hash_password(user_data.password),
        "display_name": user_data.display_name,
        "bio": "",
        "avatar": None,
        "profile_picture": None,
        "total_doses_logged": 0,
        "longest_streak": 0,
        "current_streak": 0,
        "total_days_tracked": 0,
        "created_at": datetime.utcnow(),
        "show_peptides_to_friends": True,
        "show_only_streak_data": False,
        "appear_on_leaderboards": True,
        "allow_motivations": True,
        "friends_list_public": False,
        "onboarding_completed": False,
        "selected_peptides": [],
        "interested_peptides": [],
    }
    
    await db.users.insert_one(user)
    token = create_token(user_id)
    
    return TokenResponse(access_token=token, user=user_to_profile(user))

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email.lower()})
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_token(user["id"])
    return TokenResponse(access_token=token, user=user_to_profile(user))

class GoogleAuthRequest(BaseModel):
    session_id: str

class AppleAuthRequest(BaseModel):
    id_token: str
    display_name: Optional[str] = None

@api_router.post("/auth/google", response_model=TokenResponse)
async def google_auth(data: GoogleAuthRequest):
    """Process Google OAuth session from Emergent Auth"""
    try:
        # Call Emergent Auth to get user data
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": data.session_id},
                timeout=10.0
            )
            
            if response.status_code != 200:
                logger.error(f"Emergent Auth error: {response.text}")
                raise HTTPException(status_code=401, detail="Invalid session")
            
            google_data = response.json()
            
        email = google_data.get("email", "").lower()
        name = google_data.get("name", "")
        picture = google_data.get("picture", "")
        
        if not email:
            raise HTTPException(status_code=400, detail="No email from Google")
        
        # Check if user exists
        existing_user = await db.users.find_one({"email": email})
        
        if existing_user:
            # Update profile picture if changed
            if picture and not existing_user.get("profile_picture"):
                await db.users.update_one(
                    {"id": existing_user["id"]},
                    {"$set": {"profile_picture": picture, "google_id": google_data.get("id")}}
                )
                existing_user = await db.users.find_one({"email": email})
            
            token = create_token(existing_user["id"])
            return TokenResponse(access_token=token, user=user_to_profile(existing_user))
        
        # Create new user from Google data
        user_id = str(uuid.uuid4())
        user = {
            "id": user_id,
            "email": email,
            "display_name": name or email.split("@")[0],
            "password_hash": "",  # No password for Google users
            "google_id": google_data.get("id"),
            "profile_picture": picture,
            "total_doses_logged": 0,
            "longest_streak": 0,
            "current_streak": 0,
            "total_days_tracked": 0,
            "created_at": datetime.utcnow(),
            "show_peptides_to_friends": True,
            "show_only_streak_data": False,
            "appear_on_leaderboards": True,
            "allow_motivations": True,
            "friends_list_public": False,
            "onboarding_completed": False,
            "selected_peptides": [],
            "interested_peptides": [],
        }
        
        await db.users.insert_one(user)
        token = create_token(user_id)
        
        return TokenResponse(access_token=token, user=user_to_profile(user))
        
    except httpx.RequestError as e:
        logger.error(f"Google auth request error: {e}")
        raise HTTPException(status_code=500, detail="Authentication service unavailable")

@api_router.post("/auth/apple", response_model=TokenResponse)
async def apple_auth(data: AppleAuthRequest):
    """Process Apple Sign-In identity token"""
    from jwt.algorithms import RSAAlgorithm
    try:
        # Fetch Apple's public keys (JWKS)
        async with httpx.AsyncClient() as http_client:
            response = await http_client.get(
                "https://appleid.apple.com/auth/keys",
                timeout=10.0
            )
            if response.status_code != 200:
                logger.error(f"Failed to fetch Apple JWKS: {response.text}")
                raise HTTPException(status_code=500, detail="Failed to verify Apple token")
            apple_jwks = response.json()

        # Decode JWT header to find the key ID
        unverified_header = jwt.get_unverified_header(data.id_token)
        kid = unverified_header.get("kid")

        # Find the matching public key
        matching_key = None
        for key in apple_jwks.get("keys", []):
            if key.get("kid") == kid:
                matching_key = key
                break

        if not matching_key:
            raise HTTPException(status_code=401, detail="Apple token key not found")

        # Construct RSA public key from JWK
        public_key = RSAAlgorithm.from_jwk(matching_key)

        # Verify and decode the identity token
        apple_client_id = os.environ.get("APPLE_CLIENT_ID", "")
        decode_options = {"verify_aud": bool(apple_client_id)}
        decode_kwargs = {
            "algorithms": ["RS256"],
            "issuer": "https://appleid.apple.com",
            "options": decode_options,
        }
        if apple_client_id:
            decode_kwargs["audience"] = apple_client_id

        payload = jwt.decode(data.id_token, public_key, **decode_kwargs)

        apple_id = payload.get("sub")
        email = payload.get("email", "").lower()

        if not apple_id:
            raise HTTPException(status_code=400, detail="No user ID from Apple")

        # Check for existing user by apple_id or email
        existing_user = None
        if email:
            existing_user = await db.users.find_one({"email": email})
        if not existing_user:
            existing_user = await db.users.find_one({"apple_id": apple_id})

        if existing_user:
            # Link apple_id if not already set
            if not existing_user.get("apple_id"):
                await db.users.update_one(
                    {"id": existing_user["id"]},
                    {"$set": {"apple_id": apple_id}}
                )
            token = create_token(existing_user["id"])
            return TokenResponse(access_token=token, user=user_to_profile(existing_user))

        # Create new user from Apple data
        user_id = str(uuid.uuid4())
        display_name = data.display_name or (email.split("@")[0] if email else f"User_{apple_id[:8]}")
        user = {
            "id": user_id,
            "email": email or f"apple_{apple_id[:12]}@private.appleid.com",
            "display_name": display_name,
            "password_hash": "",
            "apple_id": apple_id,
            "profile_picture": None,
            "total_doses_logged": 0,
            "longest_streak": 0,
            "current_streak": 0,
            "total_days_tracked": 0,
            "created_at": datetime.utcnow(),
            "show_peptides_to_friends": True,
            "show_only_streak_data": False,
            "appear_on_leaderboards": True,
            "allow_motivations": True,
            "friends_list_public": False,
            "onboarding_completed": False,
            "selected_peptides": [],
            "interested_peptides": [],
        }

        await db.users.insert_one(user)
        token = create_token(user_id)
        return TokenResponse(access_token=token, user=user_to_profile(user))

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Apple token expired")
    except jwt.InvalidTokenError as e:
        logger.error(f"Apple token validation error: {e}")
        raise HTTPException(status_code=401, detail="Invalid Apple token")
    except httpx.RequestError as e:
        logger.error(f"Apple auth request error: {e}")
        raise HTTPException(status_code=500, detail="Apple authentication service unavailable")

@api_router.get("/auth/me", response_model=UserProfile)
async def get_me(current_user: dict = Depends(get_current_user)):
    return user_to_profile(current_user)

@api_router.put("/auth/profile", response_model=UserProfile)
async def update_profile(updates: UserUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in updates.dict().items() if v is not None}
    if update_data:
        await db.users.update_one({"id": current_user["id"]}, {"$set": update_data})
    
    updated_user = await db.users.find_one({"id": current_user["id"]})
    return user_to_profile(updated_user)

# ============== PEPTIDE DATABASE ROUTES ==============

@api_router.get("/peptides", response_model=List[Peptide])
async def get_peptides():
    peptides = await db.peptides.find().to_list(1000)
    return [Peptide(**p) for p in peptides]

@api_router.get("/peptides/{peptide_id}", response_model=Peptide)
async def get_peptide(peptide_id: str):
    peptide = await db.peptides.find_one({"id": peptide_id})
    if not peptide:
        raise HTTPException(status_code=404, detail="Peptide not found")
    return Peptide(**peptide)

@api_router.get("/peptides/search/{query}")
async def search_peptides(query: str):
    peptides = await db.peptides.find({
        "name": {"$regex": query, "$options": "i"}
    }).to_list(100)
    return [Peptide(**p) for p in peptides]

# ============== FAVORITES ROUTES ==============

@api_router.get("/favorites", response_model=List[str])
async def get_favorites(current_user: dict = Depends(get_current_user)):
    favorites = await db.favorites.find({"user_id": current_user["id"]}).to_list(100)
    return [f["peptide_id"] for f in favorites]

@api_router.post("/favorites/{peptide_id}")
async def add_favorite(peptide_id: str, current_user: dict = Depends(get_current_user)):
    existing = await db.favorites.find_one({
        "user_id": current_user["id"],
        "peptide_id": peptide_id
    })
    if not existing:
        await db.favorites.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": current_user["id"],
            "peptide_id": peptide_id,
            "created_at": datetime.utcnow()
        })
    return {"success": True}

@api_router.delete("/favorites/{peptide_id}")
async def remove_favorite(peptide_id: str, current_user: dict = Depends(get_current_user)):
    await db.favorites.delete_one({
        "user_id": current_user["id"],
        "peptide_id": peptide_id
    })
    return {"success": True}

# ============== VIAL INVENTORY ROUTES ==============

@api_router.get("/vials", response_model=List[Vial])
async def get_vials(current_user: dict = Depends(get_current_user)):
    vials = await db.vials.find({"user_id": current_user["id"], "is_active": True}).to_list(100)
    return [Vial(**v) for v in vials]

@api_router.get("/vials/all", response_model=List[Vial])
async def get_all_vials(current_user: dict = Depends(get_current_user)):
    """Get all vials including inactive/empty ones"""
    vials = await db.vials.find({"user_id": current_user["id"]}).to_list(100)
    return [Vial(**v) for v in vials]

@api_router.get("/vials/low-stock")
async def get_low_stock_vials(current_user: dict = Depends(get_current_user)):
    """Get vials with less than 20% remaining"""
    vials = await db.vials.find({"user_id": current_user["id"], "is_active": True}).to_list(100)
    low_stock = []
    for v in vials:
        if v.get("total_amount_mg", 0) > 0:
            remaining_pct = (v.get("remaining_amount_mg", 0) / v["total_amount_mg"]) * 100
            if remaining_pct < 20:
                v["remaining_percentage"] = remaining_pct
                low_stock.append(v)
    return low_stock

@api_router.post("/vials", response_model=Vial)
async def create_vial(vial_data: VialCreate, current_user: dict = Depends(get_current_user)):
    # Calculate concentration if reconstitution provided
    concentration = None
    if vial_data.reconstitution_ml and vial_data.reconstitution_ml > 0:
        concentration = (vial_data.total_amount_mg * 1000) / vial_data.reconstitution_ml  # mcg/mL
    
    vial = Vial(
        user_id=current_user["id"],
        peptide_id=vial_data.peptide_id,
        peptide_name=vial_data.peptide_name,
        total_amount_mg=vial_data.total_amount_mg,
        remaining_amount_mg=vial_data.total_amount_mg,  # Start full
        cost=vial_data.cost,
        purchase_date=datetime.fromisoformat(vial_data.purchase_date) if vial_data.purchase_date else None,
        expiry_date=datetime.fromisoformat(vial_data.expiry_date) if vial_data.expiry_date else None,
        reconstitution_ml=vial_data.reconstitution_ml,
        concentration_mcg_per_ml=concentration,
        notes=vial_data.notes
    )
    await db.vials.insert_one(vial.dict())
    return vial

@api_router.put("/vials/{vial_id}", response_model=Vial)
async def update_vial(vial_id: str, vial_data: VialUpdate, current_user: dict = Depends(get_current_user)):
    vial = await db.vials.find_one({"id": vial_id, "user_id": current_user["id"]})
    if not vial:
        raise HTTPException(status_code=404, detail="Vial not found")
    
    update_fields = {k: v for k, v in vial_data.dict().items() if v is not None}
    if "expiry_date" in update_fields and isinstance(update_fields["expiry_date"], str):
        update_fields["expiry_date"] = datetime.fromisoformat(update_fields["expiry_date"])
    
    if update_fields:
        await db.vials.update_one({"id": vial_id}, {"$set": update_fields})
    
    updated = await db.vials.find_one({"id": vial_id})
    return Vial(**updated)

@api_router.post("/vials/{vial_id}/deduct")
async def deduct_from_vial(vial_id: str, amount_mcg: float, current_user: dict = Depends(get_current_user)):
    """Deduct amount from vial after logging a dose"""
    vial = await db.vials.find_one({"id": vial_id, "user_id": current_user["id"]})
    if not vial:
        raise HTTPException(status_code=404, detail="Vial not found")
    
    amount_mg = amount_mcg / 1000  # Convert mcg to mg
    new_remaining = max(0, vial.get("remaining_amount_mg", 0) - amount_mg)
    
    # Mark as inactive if empty
    is_active = new_remaining > 0
    
    await db.vials.update_one(
        {"id": vial_id},
        {"$set": {"remaining_amount_mg": new_remaining, "is_active": is_active}}
    )
    
    return {
        "vial_id": vial_id,
        "deducted_mg": amount_mg,
        "remaining_mg": new_remaining,
        "is_active": is_active
    }

@api_router.delete("/vials/{vial_id}")
async def delete_vial(vial_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.vials.delete_one({"id": vial_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Vial not found")
    return {"success": True}

# ============== STACKING PRESETS ROUTES ==============

@api_router.get("/stacks", response_model=List[Stack])
async def get_stacks(current_user: dict = Depends(get_current_user)):
    """Get user's saved stacks"""
    stacks = await db.stacks.find({"user_id": current_user["id"]}).to_list(100)
    return [Stack(**s) for s in stacks]

@api_router.get("/stacks/community")
async def get_community_stacks(current_user: dict = Depends(get_current_user)):
    """Get public stacks from community"""
    stacks = await db.stacks.find({"is_public": True}).to_list(50)
    result = []
    for s in stacks:
        # Get creator info
        creator = await db.users.find_one({"id": s["user_id"]})
        stack_data = Stack(**s).dict()
        stack_data["creator_name"] = creator.get("display_name", "Unknown") if creator else "Unknown"
        result.append(stack_data)
    return result

@api_router.post("/stacks", response_model=Stack)
async def create_stack(stack_data: StackCreate, current_user: dict = Depends(get_current_user)):
    stack = Stack(
        user_id=current_user["id"],
        name=stack_data.name,
        description=stack_data.description,
        peptides=stack_data.peptides,
        category=stack_data.category,
        is_public=stack_data.is_public
    )
    await db.stacks.insert_one(stack.dict())
    return stack

@api_router.put("/stacks/{stack_id}", response_model=Stack)
async def update_stack(stack_id: str, stack_data: StackUpdate, current_user: dict = Depends(get_current_user)):
    stack = await db.stacks.find_one({"id": stack_id, "user_id": current_user["id"]})
    if not stack:
        raise HTTPException(status_code=404, detail="Stack not found")
    
    update_fields = {k: v for k, v in stack_data.dict().items() if v is not None}
    if "peptides" in update_fields:
        update_fields["peptides"] = [p.dict() if hasattr(p, 'dict') else p for p in update_fields["peptides"]]
    
    if update_fields:
        await db.stacks.update_one({"id": stack_id}, {"$set": update_fields})
    
    updated = await db.stacks.find_one({"id": stack_id})
    return Stack(**updated)

@api_router.delete("/stacks/{stack_id}")
async def delete_stack(stack_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.stacks.delete_one({"id": stack_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Stack not found")
    return {"success": True}

@api_router.post("/stacks/{stack_id}/apply")
async def apply_stack_to_protocol(stack_id: str, current_user: dict = Depends(get_current_user)):
    """Create a new protocol from a stack"""
    stack = await db.stacks.find_one({
        "$or": [
            {"id": stack_id, "user_id": current_user["id"]},
            {"id": stack_id, "is_public": True}
        ]
    })
    if not stack:
        raise HTTPException(status_code=404, detail="Stack not found")
    
    # Convert stack peptides to protocol format
    protocol_peptides = []
    for sp in stack.get("peptides", []):
        protocol_peptides.append(ProtocolPeptide(
            peptide_id=sp["peptide_id"],
            peptide_name=sp["peptide_name"],
            dose_mcg=sp["dose_mcg"],
            schedule_type=sp.get("frequency", "daily"),
            reminder_time=sp.get("timing")
        ))
    
    protocol = Protocol(
        user_id=current_user["id"],
        name=f"{stack['name']} Protocol",
        peptides=protocol_peptides
    )
    await db.protocols.insert_one(protocol.dict())
    return protocol

# ============== COST TRACKING ROUTES ==============

@api_router.get("/costs/summary")
async def get_cost_summary(current_user: dict = Depends(get_current_user)):
    """Get cost tracking summary"""
    vials = await db.vials.find({"user_id": current_user["id"]}).to_list(500)
    
    total_spent = 0
    by_peptide = {}
    by_month = {}
    
    for v in vials:
        cost = v.get("cost", 0) or 0
        total_spent += cost
        
        # By peptide
        peptide_name = v.get("peptide_name", "Unknown")
        by_peptide[peptide_name] = by_peptide.get(peptide_name, 0) + cost
        
        # By month
        purchase_date = v.get("purchase_date") or v.get("created_at")
        if purchase_date:
            month_key = purchase_date.strftime("%Y-%m")
            by_month[month_key] = by_month.get(month_key, 0) + cost
    
    # Calculate monthly average
    num_months = max(1, len(by_month))
    monthly_average = total_spent / num_months
    
    # Calculate cost per dose
    doses = await db.dose_logs.find({"user_id": current_user["id"]}).to_list(10000)
    num_doses = len(doses)
    cost_per_dose = total_spent / num_doses if num_doses > 0 else 0
    
    return CostSummary(
        total_spent=round(total_spent, 2),
        monthly_average=round(monthly_average, 2),
        cost_per_dose_average=round(cost_per_dose, 2),
        by_peptide=by_peptide,
        by_month=dict(sorted(by_month.items()))
    )

# ============== PROTOCOL ROUTES ==============

@api_router.get("/protocols", response_model=List[Protocol])
async def get_protocols(current_user: dict = Depends(get_current_user)):
    protocols = await db.protocols.find({"user_id": current_user["id"]}).to_list(100)
    return [Protocol(**p) for p in protocols]

@api_router.post("/protocols", response_model=Protocol)
async def create_protocol(protocol_data: ProtocolCreate, current_user: dict = Depends(get_current_user)):
    protocol = Protocol(
        user_id=current_user["id"],
        name=protocol_data.name,
        peptides=protocol_data.peptides
    )
    await db.protocols.insert_one(protocol.dict())
    return protocol

@api_router.put("/protocols/{protocol_id}", response_model=Protocol)
async def update_protocol(protocol_id: str, protocol_data: ProtocolCreate, current_user: dict = Depends(get_current_user)):
    protocol = await db.protocols.find_one({"id": protocol_id, "user_id": current_user["id"]})
    if not protocol:
        raise HTTPException(status_code=404, detail="Protocol not found")
    
    update_data = {
        "name": protocol_data.name,
        "peptides": [p.dict() for p in protocol_data.peptides]
    }
    await db.protocols.update_one({"id": protocol_id}, {"$set": update_data})
    
    updated = await db.protocols.find_one({"id": protocol_id})
    return Protocol(**updated)

@api_router.delete("/protocols/{protocol_id}")
async def delete_protocol(protocol_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.protocols.delete_one({"id": protocol_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Protocol not found")
    return {"success": True}

@api_router.put("/protocols/{protocol_id}/toggle")
async def toggle_protocol(protocol_id: str, current_user: dict = Depends(get_current_user)):
    protocol = await db.protocols.find_one({"id": protocol_id, "user_id": current_user["id"]})
    if not protocol:
        raise HTTPException(status_code=404, detail="Protocol not found")
    
    new_status = not protocol.get("is_active", True)
    await db.protocols.update_one({"id": protocol_id}, {"$set": {"is_active": new_status}})
    return {"is_active": new_status}

# ============== DOSE LOGGING ROUTES ==============

@api_router.get("/doses")
async def get_doses(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {"user_id": current_user["id"]}
    if start_date:
        query["scheduled_date"] = {"$gte": start_date}
    if end_date:
        if "scheduled_date" in query:
            query["scheduled_date"]["$lte"] = end_date
        else:
            query["scheduled_date"] = {"$lte": end_date}
    
    doses = await db.doses.find(query).sort("logged_at", -1).to_list(1000)
    return [DoseLog(**d) for d in doses]

@api_router.post("/doses", response_model=DoseLog)
async def log_dose(dose_data: DoseLogCreate, current_user: dict = Depends(get_current_user)):
    scheduled_date = dose_data.scheduled_date or datetime.utcnow().strftime("%Y-%m-%d")
    
    dose = DoseLog(
        user_id=current_user["id"],
        protocol_id=dose_data.protocol_id,
        peptide_id=dose_data.peptide_id,
        peptide_name=dose_data.peptide_name,
        dose_mcg=dose_data.dose_mcg,
        scheduled_date=scheduled_date,
        photo_url=dose_data.photo_url,
        notes=dose_data.notes,
        vial_id=dose_data.vial_id
    )
    await db.doses.insert_one(dose.dict())
    
    # If linked to a vial, deduct from inventory
    if dose_data.vial_id:
        vial = await db.vials.find_one({"id": dose_data.vial_id, "user_id": current_user["id"]})
        if vial:
            amount_mg = dose_data.dose_mcg / 1000
            new_remaining = max(0, vial.get("remaining_amount_mg", 0) - amount_mg)
            is_active = new_remaining > 0
            await db.vials.update_one(
                {"id": dose_data.vial_id},
                {"$set": {"remaining_amount_mg": new_remaining, "is_active": is_active}}
            )
    
    # Update user stats
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$inc": {"total_doses_logged": 1}}
    )
    
    # Update streak
    await update_user_streak(current_user["id"])
    
    return dose

@api_router.delete("/doses/{dose_id}")
async def delete_dose(dose_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.doses.delete_one({"id": dose_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Dose not found")
    
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$inc": {"total_doses_logged": -1}}
    )
    return {"success": True}

async def update_user_streak(user_id: str):
    """Calculate and update user's streak based on dose logs"""
    today = datetime.utcnow().date()
    
    # Get unique logged dates - only fetch scheduled_date field for efficiency
    doses = await db.doses.find(
        {"user_id": user_id}, 
        {"scheduled_date": 1, "_id": 0}
    ).to_list(5000)
    logged_dates = set(d["scheduled_date"] for d in doses)
    
    # Calculate current streak
    current_streak = 0
    check_date = today
    while True:
        date_str = check_date.strftime("%Y-%m-%d")
        if date_str in logged_dates:
            current_streak += 1
            check_date -= timedelta(days=1)
        else:
            # Allow checking yesterday if today hasn't been logged yet
            if check_date == today:
                check_date -= timedelta(days=1)
                continue
            break
    
    # Get user's longest streak
    user = await db.users.find_one({"id": user_id})
    longest_streak = max(user.get("longest_streak", 0), current_streak)
    total_days = len(logged_dates)
    
    await db.users.update_one(
        {"id": user_id},
        {"$set": {
            "current_streak": current_streak,
            "longest_streak": longest_streak,
            "total_days_tracked": total_days
        }}
    )

# ============== FRIEND ROUTES ==============

@api_router.get("/friends")
async def get_friends(current_user: dict = Depends(get_current_user)):
    # Get accepted friend requests where user is either sender or receiver
    requests = await db.friend_requests.find({
        "$or": [
            {"from_user_id": current_user["id"], "status": "accepted"},
            {"to_user_id": current_user["id"], "status": "accepted"}
        ]
    }).to_list(1000)
    
    friend_ids = []
    for req in requests:
        if req["from_user_id"] == current_user["id"]:
            friend_ids.append(req["to_user_id"])
        else:
            friend_ids.append(req["from_user_id"])
    
    if not friend_ids:
        return []
    
    friends = await db.users.find({"id": {"$in": friend_ids}}).to_list(1000)
    
    # Batch fetch all friend data to avoid N+1 queries
    week_start = (datetime.utcnow() - timedelta(days=7)).strftime("%Y-%m-%d")
    
    # Batch get doses count for all friends
    doses_pipeline = [
        {"$match": {"user_id": {"$in": friend_ids}, "scheduled_date": {"$gte": week_start}}},
        {"$group": {"_id": "$user_id", "count": {"$sum": 1}}}
    ]
    doses_results = await db.doses.aggregate(doses_pipeline).to_list(1000)
    doses_by_user = {d["_id"]: d["count"] for d in doses_results}
    
    # Batch get protocols for all friends
    all_protocols = await db.protocols.find({
        "user_id": {"$in": friend_ids},
        "is_active": True
    }).to_list(1000)
    protocols_by_user = {}
    for p in all_protocols:
        if p["user_id"] not in protocols_by_user:
            protocols_by_user[p["user_id"]] = []
        protocols_by_user[p["user_id"]].append(p)
    
    # Build friend activity data
    result = []
    for friend in friends:
        friend_id = friend["id"]
        doses_this_week = doses_by_user.get(friend_id, 0)
        
        # Get peptide names from protocols
        peptide_names = []
        for p in protocols_by_user.get(friend_id, []):
            for pep in p.get("peptides", []):
                if pep.get("peptide_name") not in peptide_names:
                    peptide_names.append(pep.get("peptide_name"))
        
        # Calculate weekly adherence (simplified)
        expected_doses = 7 * len(peptide_names) if peptide_names else 7
        adherence = min(100, round((doses_this_week / expected_doses) * 100)) if expected_doses > 0 else 0
        
        # Count missed days this week
        missed_days = max(0, 7 - doses_this_week) if peptide_names else 0
        
        friend_data = {
            "id": friend["id"],
            "display_name": friend["display_name"],
            "avatar": friend.get("avatar"),
            "current_streak": friend.get("current_streak", 0),
            "missed_this_week": missed_days,
            "weekly_adherence": adherence,
            "peptides": peptide_names if friend.get("show_peptides_to_friends", True) and not friend.get("show_only_streak_data", False) else [],
            "allow_motivations": friend.get("allow_motivations", True)
        }
        result.append(friend_data)
    
    return result

@api_router.get("/friends/requests")
async def get_friend_requests(current_user: dict = Depends(get_current_user)):
    # Get pending requests sent to current user
    requests = await db.friend_requests.find({
        "to_user_id": current_user["id"],
        "status": "pending"
    }).to_list(100)
    
    result = []
    for req in requests:
        from_user = await db.users.find_one({"id": req["from_user_id"]})
        if from_user:
            result.append({
                "id": req["id"],
                "from_user": {
                    "id": from_user["id"],
                    "display_name": from_user["display_name"],
                    "avatar": from_user.get("avatar")
                },
                "created_at": req["created_at"]
            })
    
    return result

@api_router.post("/friends/request/{user_id}")
async def send_friend_request(user_id: str, current_user: dict = Depends(get_current_user)):
    if user_id == current_user["id"]:
        raise HTTPException(status_code=400, detail="Cannot add yourself as friend")
    
    # Check if target user exists
    target_user = await db.users.find_one({"id": user_id})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check for existing request
    existing = await db.friend_requests.find_one({
        "$or": [
            {"from_user_id": current_user["id"], "to_user_id": user_id},
            {"from_user_id": user_id, "to_user_id": current_user["id"]}
        ]
    })
    if existing:
        raise HTTPException(status_code=400, detail="Friend request already exists")
    
    request = FriendRequest(
        from_user_id=current_user["id"],
        to_user_id=user_id
    )
    await db.friend_requests.insert_one(request.dict())
    return {"success": True, "request_id": request.id}

@api_router.put("/friends/request/{request_id}/accept")
async def accept_friend_request(request_id: str, current_user: dict = Depends(get_current_user)):
    request = await db.friend_requests.find_one({
        "id": request_id,
        "to_user_id": current_user["id"],
        "status": "pending"
    })
    if not request:
        raise HTTPException(status_code=404, detail="Friend request not found")
    
    await db.friend_requests.update_one(
        {"id": request_id},
        {"$set": {"status": "accepted"}}
    )
    return {"success": True}

@api_router.put("/friends/request/{request_id}/decline")
async def decline_friend_request(request_id: str, current_user: dict = Depends(get_current_user)):
    request = await db.friend_requests.find_one({
        "id": request_id,
        "to_user_id": current_user["id"],
        "status": "pending"
    })
    if not request:
        raise HTTPException(status_code=404, detail="Friend request not found")
    
    await db.friend_requests.update_one(
        {"id": request_id},
        {"$set": {"status": "declined"}}
    )
    return {"success": True}

@api_router.delete("/friends/{friend_id}")
async def remove_friend(friend_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.friend_requests.delete_one({
        "$or": [
            {"from_user_id": current_user["id"], "to_user_id": friend_id, "status": "accepted"},
            {"from_user_id": friend_id, "to_user_id": current_user["id"], "status": "accepted"}
        ]
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Friend not found")
    return {"success": True}

@api_router.get("/users/search/{query}")
async def search_users(query: str, current_user: dict = Depends(get_current_user)):
    users = await db.users.find({
        "display_name": {"$regex": query, "$options": "i"},
        "id": {"$ne": current_user["id"]}
    }).to_list(20)
    
    return [{
        "id": u["id"],
        "display_name": u["display_name"],
        "avatar": u.get("avatar")
    } for u in users]

# ============== MOTIVATION ROUTES ==============

@api_router.post("/motivations", response_model=Motivation)
async def send_motivation(motivation_data: MotivationCreate, current_user: dict = Depends(get_current_user)):
    # Check if target user exists and allows motivations
    target = await db.users.find_one({"id": motivation_data.to_user_id})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    
    if not target.get("allow_motivations", True):
        raise HTTPException(status_code=400, detail="User has disabled motivations")
    
    # Check daily limit (3 per friend per day)
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    count = await db.motivations.count_documents({
        "from_user_id": current_user["id"],
        "to_user_id": motivation_data.to_user_id,
        "created_at": {"$gte": today_start}
    })
    if count >= 3:
        raise HTTPException(status_code=400, detail="Daily motivation limit reached for this friend")
    
    motivation = Motivation(
        from_user_id=current_user["id"],
        from_user_name=current_user["display_name"],
        to_user_id=motivation_data.to_user_id,
        message=motivation_data.message[:100]  # Limit to 100 chars
    )
    await db.motivations.insert_one(motivation.dict())
    
    # Send push notification to recipient if they have a push token
    if target.get("push_token"):
        await send_expo_push_notification(
            push_token=target["push_token"],
            title=f"💪 {current_user['display_name']} sent you motivation!",
            body=motivation_data.message[:100] or "Keep going! You've got this!",
            data={"type": "motivation", "from_user_id": current_user["id"]}
        )
    
    return motivation

@api_router.get("/motivations/received")
async def get_received_motivations(current_user: dict = Depends(get_current_user)):
    week_start = datetime.utcnow() - timedelta(days=7)
    motivations = await db.motivations.find({
        "to_user_id": current_user["id"],
        "created_at": {"$gte": week_start}
    }).sort("created_at", -1).to_list(100)
    
    return {
        "count_this_week": len(motivations),
        "motivations": [Motivation(**m) for m in motivations[:20]]
    }

# ============== LEADERBOARD ROUTES ==============

@api_router.get("/leaderboard")
async def get_leaderboard(current_user: dict = Depends(get_current_user)):
    # Get friends who appear on leaderboards
    friends_data = await get_friends(current_user)
    
    # Add current user to the mix
    current_user_data = {
        "id": current_user["id"],
        "display_name": current_user["display_name"],
        "avatar": current_user.get("avatar"),
        "current_streak": current_user.get("current_streak", 0),
        "weekly_adherence": 100,  # Calculate properly
        "is_current_user": True
    }
    
    # Calculate current user's weekly adherence
    week_start = (datetime.utcnow() - timedelta(days=7)).strftime("%Y-%m-%d")
    doses_this_week = await db.doses.count_documents({
        "user_id": current_user["id"],
        "scheduled_date": {"$gte": week_start}
    })
    
    protocols = await db.protocols.find({
        "user_id": current_user["id"],
        "is_active": True
    }).to_list(10)
    
    peptide_count = sum(len(p.get("peptides", [])) for p in protocols)
    expected_doses = 7 * peptide_count if peptide_count > 0 else 7
    current_user_data["weekly_adherence"] = min(100, round((doses_this_week / expected_doses) * 100)) if expected_doses > 0 else 0
    
    # Filter friends who appear on leaderboards
    leaderboard_users = [current_user_data]
    for f in friends_data:
        friend_user = await db.users.find_one({"id": f["id"]})
        if friend_user and friend_user.get("appear_on_leaderboards", True):
            leaderboard_users.append({
                **f,
                "is_current_user": False
            })
    
    # Sort by streak
    streak_leaderboard = sorted(leaderboard_users, key=lambda x: x["current_streak"], reverse=True)[:10]
    
    # Sort by adherence
    adherence_leaderboard = sorted(leaderboard_users, key=lambda x: x.get("weekly_adherence", 0), reverse=True)[:10]
    
    return {
        "streak_leaderboard": streak_leaderboard,
        "adherence_leaderboard": adherence_leaderboard
    }

# ============== DASHBOARD ROUTES ==============

@api_router.get("/dashboard")
async def get_dashboard(current_user: dict = Depends(get_current_user)):
    today = datetime.utcnow().strftime("%Y-%m-%d")
    
    # Get today's scheduled doses from active protocols
    protocols = await db.protocols.find({
        "user_id": current_user["id"],
        "is_active": True
    }).to_list(100)
    
    # Get today's logged doses
    logged_today = await db.doses.find({
        "user_id": current_user["id"],
        "scheduled_date": today
    }).to_list(100)
    logged_peptide_ids = set(d["peptide_id"] for d in logged_today)
    
    # Determine which doses are due today
    day_of_week = datetime.utcnow().weekday()  # 0 = Monday
    scheduled_today = []
    
    for protocol in protocols:
        for peptide in protocol.get("peptides", []):
            schedule = peptide.get("schedule_type", "daily")
            is_due = False
            
            if schedule == "daily":
                is_due = True
            elif schedule == "eod":  # Every other day
                # Simple: odd days
                is_due = datetime.utcnow().day % 2 == 1
            elif schedule == "5on2off":
                is_due = day_of_week < 5  # Mon-Fri
            elif schedule == "weekly":
                is_due = day_of_week == 0  # Monday
            elif schedule == "custom":
                custom_days = peptide.get("custom_days", [])
                is_due = day_of_week in custom_days
            
            if is_due:
                scheduled_today.append({
                    "protocol_id": protocol["id"],
                    "protocol_name": protocol["name"],
                    "peptide_id": peptide["peptide_id"],
                    "peptide_name": peptide["peptide_name"],
                    "dose_mcg": peptide["dose_mcg"],
                    "reminder_time": peptide.get("reminder_time"),
                    "is_logged": peptide["peptide_id"] in logged_peptide_ids
                })
    
    # Get motivations this week
    week_start = datetime.utcnow() - timedelta(days=7)
    motivation_count = await db.motivations.count_documents({
        "to_user_id": current_user["id"],
        "created_at": {"$gte": week_start}
    })
    
    # Get pending friend requests
    pending_requests = await db.friend_requests.count_documents({
        "to_user_id": current_user["id"],
        "status": "pending"
    })
    
    return {
        "user": user_to_profile(current_user),
        "scheduled_today": scheduled_today,
        "completed_today": len(logged_peptide_ids),
        "total_today": len(scheduled_today),
        "motivations_this_week": motivation_count,
        "pending_friend_requests": pending_requests
    }

# ============== SEED PEPTIDE DATABASE ==============

@api_router.post("/seed-peptides")
async def seed_peptides():
    """Seed the database with common peptides"""
    peptides = [
        {
            "id": str(uuid.uuid4()),
            "name": "BPC-157",
            "description": "Body Protection Compound-157 is a synthetic peptide derived from a protein found in gastric juice. Known for healing properties.",
            "common_dose_range": "250-500 mcg",
            "frequency": "1-2x daily",
            "timing": "Morning or before bed, can be taken with food",
            "half_life": "~4 hours",
            "storage": "Refrigerate after reconstitution. Stable for 4-6 weeks.",
            "category": "Healing",
            "notes": "Can be injected subcutaneously near injury site or systemically."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "TB-500",
            "description": "Thymosin Beta-4 is a naturally occurring peptide that promotes tissue repair, cell migration, and reduces inflammation.",
            "common_dose_range": "2-5 mg per week",
            "frequency": "2-3x weekly",
            "timing": "Any time, not meal dependent",
            "half_life": "~2-3 hours (effects last longer)",
            "storage": "Refrigerate after reconstitution. Use within 2-3 weeks.",
            "category": "Healing",
            "notes": "Often stacked with BPC-157 for enhanced healing."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Semaglutide",
            "description": "GLP-1 receptor agonist used for weight management and blood sugar control. Reduces appetite and slows gastric emptying.",
            "common_dose_range": "0.25-2.4 mg weekly",
            "frequency": "Once weekly",
            "timing": "Same day each week, any time",
            "half_life": "~7 days",
            "storage": "Refrigerate. Stable for 4 weeks at room temp after first use.",
            "category": "Metabolic",
            "notes": "Start low and titrate up slowly to minimize GI side effects."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Tirzepatide",
            "description": "Dual GIP/GLP-1 receptor agonist for weight loss and glucose control. More effective than single-receptor agonists.",
            "common_dose_range": "2.5-15 mg weekly",
            "frequency": "Once weekly",
            "timing": "Same day each week, any time",
            "half_life": "~5 days",
            "storage": "Refrigerate. Use within 21 days after first use.",
            "category": "Metabolic",
            "notes": "Titrate slowly: 2.5mg → 5mg → 7.5mg → 10mg → 12.5mg → 15mg"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "CJC-1295",
            "description": "Growth hormone releasing hormone (GHRH) analog that stimulates natural GH release. Often used with Ipamorelin.",
            "common_dose_range": "100-300 mcg",
            "frequency": "1-3x daily",
            "timing": "Before bed on empty stomach, or morning fasted",
            "half_life": "~30 min (DAC version: 6-8 days)",
            "storage": "Refrigerate after reconstitution. Use within 4 weeks.",
            "category": "Growth Hormone",
            "notes": "Best combined with a GHRP like Ipamorelin for synergistic effect."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Ipamorelin",
            "description": "Selective growth hormone secretagogue (GHRP) that stimulates GH release without affecting cortisol or prolactin.",
            "common_dose_range": "100-300 mcg",
            "frequency": "1-3x daily",
            "timing": "Before bed on empty stomach, or morning fasted",
            "half_life": "~2 hours",
            "storage": "Refrigerate after reconstitution. Use within 4 weeks.",
            "category": "Growth Hormone",
            "notes": "Can be used alone or stacked with CJC-1295 for enhanced GH release."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "GHK-Cu",
            "description": "Copper peptide with regenerative properties. Promotes collagen synthesis, skin healing, and anti-aging effects.",
            "common_dose_range": "1-2 mg daily",
            "frequency": "Daily",
            "timing": "Any time, not meal dependent",
            "half_life": "~1-2 hours",
            "storage": "Refrigerate after reconstitution. Use within 2-3 weeks.",
            "category": "Anti-Aging",
            "notes": "Can be used topically or injected subcutaneously."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "PT-141",
            "description": "Bremelanotide is a melanocortin receptor agonist used for sexual dysfunction. Works on the central nervous system.",
            "common_dose_range": "0.5-2 mg",
            "frequency": "As needed, max 1x per 24 hours",
            "timing": "45-60 minutes before activity",
            "half_life": "~2.5 hours",
            "storage": "Refrigerate after reconstitution. Use within 4 weeks.",
            "category": "Sexual Health",
            "notes": "May cause nausea. Start with lower dose. Max 8 doses/month."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "MOTS-c",
            "description": "Mitochondrial-derived peptide that regulates metabolic homeostasis. Enhances exercise capacity and insulin sensitivity.",
            "common_dose_range": "5-10 mg weekly",
            "frequency": "1-3x weekly",
            "timing": "Morning or pre-workout",
            "half_life": "~3-4 hours",
            "storage": "Refrigerate after reconstitution. Use within 3 weeks.",
            "category": "Metabolic",
            "notes": "Research peptide. Works well for metabolic optimization."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Epithalon",
            "description": "Tetrapeptide that activates telomerase, potentially extending telomere length. Anti-aging properties.",
            "common_dose_range": "5-10 mg daily",
            "frequency": "Daily for 10-20 days, then break",
            "timing": "Any time",
            "half_life": "~30 minutes",
            "storage": "Refrigerate after reconstitution. Use within 2 weeks.",
            "category": "Anti-Aging",
            "notes": "Typically used in cycles: 10-20 days on, then 4-6 months off."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Selank",
            "description": "Synthetic peptide with anxiolytic and nootropic effects. Modulates GABA and enhances cognitive function.",
            "common_dose_range": "250-500 mcg",
            "frequency": "1-3x daily",
            "timing": "Morning or as needed for anxiety",
            "half_life": "~20-30 minutes",
            "storage": "Refrigerate. Use within 2-3 weeks.",
            "category": "Nootropic",
            "notes": "Often used intranasally. Effects are cumulative over time."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Semax",
            "description": "Neuroprotective peptide that enhances BDNF and cognitive function. Originally developed for stroke recovery.",
            "common_dose_range": "300-900 mcg",
            "frequency": "1-3x daily",
            "timing": "Morning for cognitive benefits",
            "half_life": "~2-3 minutes (effects last hours)",
            "storage": "Refrigerate. Use within 2 weeks.",
            "category": "Nootropic",
            "notes": "Usually administered intranasally. Start with lower dose."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "NAD+",
            "description": "Nicotinamide Adenine Dinucleotide is a coenzyme essential for cellular energy production and DNA repair. Anti-aging and metabolic benefits.",
            "common_dose_range": "100-500 mg",
            "frequency": "Daily or 2-3x weekly",
            "timing": "Morning preferred, can cause energy boost",
            "half_life": "~2-4 hours",
            "storage": "Refrigerate. Protect from light. Use within 2 weeks.",
            "category": "Anti-Aging",
            "notes": "Can be administered IV, IM, or subcutaneously. IV infusions may cause flushing."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Melanotan 2",
            "description": "Synthetic melanocortin peptide that stimulates melanin production for tanning. Also has libido-enhancing effects.",
            "common_dose_range": "250-500 mcg",
            "frequency": "Daily during loading, then 1-2x weekly maintenance",
            "timing": "Any time, UV exposure enhances effects",
            "half_life": "~33 hours",
            "storage": "Refrigerate after reconstitution. Use within 4-6 weeks.",
            "category": "Cosmetic",
            "notes": "Start low (100-250mcg) to assess tolerance. May cause nausea, facial flushing."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "DSIP",
            "description": "Delta Sleep-Inducing Peptide promotes deep, restorative sleep. Also has stress-reducing and recovery-enhancing properties.",
            "common_dose_range": "100-300 mcg",
            "frequency": "Daily or as needed",
            "timing": "30-60 minutes before bed",
            "half_life": "~15-25 minutes",
            "storage": "Refrigerate after reconstitution. Use within 2-3 weeks.",
            "category": "Sleep",
            "notes": "Best used in cycles. Can be combined with other sleep aids carefully."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "HGH (Somatropin)",
            "description": "Human Growth Hormone promotes muscle growth, fat loss, and tissue repair. Prescription medication in most countries.",
            "common_dose_range": "1-4 IU daily",
            "frequency": "Daily, often split AM/PM",
            "timing": "Morning and/or before bed on empty stomach",
            "half_life": "~2-3 hours",
            "storage": "Refrigerate. Do not freeze. Use within 28 days after reconstitution.",
            "category": "Growth Hormone",
            "notes": "Prescription required. Start low (1-2 IU) and titrate. Monitor IGF-1 levels."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "AOD-9604",
            "description": "Anti-Obesity Drug fragment of HGH (176-191). Promotes fat burning without the growth effects of full HGH.",
            "common_dose_range": "300-500 mcg",
            "frequency": "Daily",
            "timing": "Morning fasted or before bed",
            "half_life": "~30 minutes",
            "storage": "Refrigerate after reconstitution. Use within 4 weeks.",
            "category": "Metabolic",
            "notes": "Best results when combined with caloric deficit. Does not affect blood sugar."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Thymosin Alpha-1",
            "description": "Immune-modulating peptide that enhances T-cell function. Used for immune support and chronic infections.",
            "common_dose_range": "1.6-3.2 mg",
            "frequency": "2-3x weekly",
            "timing": "Any time",
            "half_life": "~2 hours",
            "storage": "Refrigerate after reconstitution. Use within 2 weeks.",
            "category": "Immune",
            "notes": "Often used during illness or for immune optimization. Well-tolerated."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "LL-37",
            "description": "Antimicrobial peptide with broad-spectrum activity against bacteria, viruses, and fungi. Immune system support.",
            "common_dose_range": "50-100 mcg",
            "frequency": "Daily or 2-3x weekly",
            "timing": "Any time",
            "half_life": "~4-6 hours",
            "storage": "Refrigerate after reconstitution. Use within 2 weeks.",
            "category": "Immune",
            "notes": "Can be used subcutaneously or intranasally. Start with lower doses."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Kisspeptin-10",
            "description": "Reproductive hormone regulator that stimulates GnRH release. Used for fertility and hormonal optimization.",
            "common_dose_range": "100-500 mcg",
            "frequency": "1-2x daily",
            "timing": "Morning or evening",
            "half_life": "~30 minutes",
            "storage": "Refrigerate after reconstitution. Use within 2-3 weeks.",
            "category": "Hormonal",
            "notes": "Research peptide. May increase LH and testosterone naturally."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "VIP (Vasoactive Intestinal Peptide)",
            "description": "Regulatory peptide with neuroprotective, anti-inflammatory, and vasodilatory effects. Used for CIRS and mold illness.",
            "common_dose_range": "50-200 mcg",
            "frequency": "1-4x daily",
            "timing": "Spread throughout the day",
            "half_life": "~1-2 minutes",
            "storage": "Refrigerate. Use within 1-2 weeks.",
            "category": "Therapeutic",
            "notes": "Usually administered intranasally. Part of Shoemaker CIRS protocol."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Tesamorelin",
            "description": "GHRH analog FDA-approved for HIV lipodystrophy. Stimulates natural GH release for fat reduction.",
            "common_dose_range": "1-2 mg daily",
            "frequency": "Daily",
            "timing": "Before bed on empty stomach",
            "half_life": "~26-38 minutes",
            "storage": "Refrigerate. Use within 14 days after reconstitution.",
            "category": "Growth Hormone",
            "notes": "Prescription peptide. Effective for reducing visceral fat. Monitor IGF-1."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Hexarelin",
            "description": "Potent growth hormone releasing peptide (GHRP). Stronger GH release than Ipamorelin but may affect cortisol.",
            "common_dose_range": "100-200 mcg",
            "frequency": "1-3x daily",
            "timing": "Before bed fasted, or post-workout",
            "half_life": "~1 hour",
            "storage": "Refrigerate after reconstitution. Use within 4 weeks.",
            "category": "Growth Hormone",
            "notes": "More potent than Ipamorelin. Body may develop tolerance. Cycle recommended."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Gonadorelin",
            "description": "Synthetic GnRH that stimulates LH and FSH release. Used to maintain testicular function during TRT.",
            "common_dose_range": "100-500 mcg",
            "frequency": "2-3x weekly or daily",
            "timing": "Any time, consistent timing preferred",
            "half_life": "~10-40 minutes",
            "storage": "Refrigerate after reconstitution. Use within 2-3 weeks.",
            "category": "Hormonal",
            "notes": "Alternative to HCG for maintaining fertility during testosterone therapy."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Sermorelin",
            "description": "GHRH analog that stimulates natural growth hormone release. Gentler alternative to HGH.",
            "common_dose_range": "200-500 mcg",
            "frequency": "Daily",
            "timing": "Before bed on empty stomach",
            "half_life": "~10-20 minutes",
            "storage": "Refrigerate after reconstitution. Use within 2 weeks.",
            "category": "Growth Hormone",
            "notes": "Often combined with GHRP-2 or GHRP-6. Works best long-term (3-6 months)."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "SS-31 (Elamipretide)",
            "description": "Mitochondrial-targeted peptide that improves cellular energy production. Used for mitochondrial dysfunction.",
            "common_dose_range": "10-50 mg",
            "frequency": "Daily",
            "timing": "Morning preferred",
            "half_life": "~3-4 hours",
            "storage": "Refrigerate. Protect from light. Use within 2 weeks.",
            "category": "Anti-Aging",
            "notes": "Research peptide targeting cardiolipin. May improve energy and exercise capacity."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Glow70",
            "description": "Advanced peptide complex targeting skin radiance, collagen synthesis, and cellular rejuvenation. Promotes youthful skin appearance.",
            "common_dose_range": "100-250 mcg",
            "frequency": "Daily or every other day",
            "timing": "Morning or evening, consistent timing preferred",
            "half_life": "~4-6 hours",
            "storage": "Refrigerate after reconstitution. Use within 3-4 weeks.",
            "category": "Anti-Aging",
            "notes": "Can be combined with GHK-Cu for enhanced skin benefits. Results typically visible after 4-6 weeks."
        },
        # ============== OIL-BASED INJECTABLES ==============
        {
            "id": str(uuid.uuid4()),
            "name": "Testosterone Enanthate (Test E)",
            "description": "Long-acting testosterone ester. Most commonly used form of injectable testosterone for TRT and performance enhancement.",
            "common_dose_range": "100-250 mg/week",
            "frequency": "1-2x weekly",
            "timing": "Consistent schedule, same day(s) each week",
            "half_life": "~4.5 days",
            "storage": "Store at room temperature. Protect from light.",
            "category": "Oil-Based Injectable",
            "notes": "Most popular testosterone ester. Typically dosed at 250mg/mL. IM or subcutaneous injection.",
            "dose_unit": "mg",
            "typical_concentration": 250
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Testosterone Cypionate (Test C)",
            "description": "Long-acting testosterone ester similar to enanthate. Preferred in the US for TRT. Slightly longer half-life than Test E.",
            "common_dose_range": "100-250 mg/week",
            "frequency": "1-2x weekly",
            "timing": "Consistent schedule, same day(s) each week",
            "half_life": "~5 days",
            "storage": "Store at room temperature. Protect from light.",
            "category": "Oil-Based Injectable",
            "notes": "US standard for TRT. Typically dosed at 200mg/mL. Interchangeable with Test E.",
            "dose_unit": "mg",
            "typical_concentration": 200
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Testosterone Propionate (Test P)",
            "description": "Short-acting testosterone ester. Faster onset but requires more frequent injections. Less water retention than longer esters.",
            "common_dose_range": "50-100 mg EOD",
            "frequency": "Every other day or daily",
            "timing": "Consistent timing each injection day",
            "half_life": "~2 days",
            "storage": "Store at room temperature. Protect from light.",
            "category": "Oil-Based Injectable",
            "notes": "Fast acting. More stable blood levels with frequent dosing. Typically 100mg/mL. Can cause more PIP.",
            "dose_unit": "mg",
            "typical_concentration": 100
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Testosterone Acetate (Test A)",
            "description": "Very short-acting testosterone ester. Rapid onset and clearance. Used when precise hormone control is needed.",
            "common_dose_range": "50-100 mg EOD",
            "frequency": "Every other day or daily",
            "timing": "Consistent timing each injection day",
            "half_life": "~1 day",
            "storage": "Store at room temperature. Protect from light.",
            "category": "Oil-Based Injectable",
            "notes": "Shortest common testosterone ester. Requires daily or EOD injections. Typically 100mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 100
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Testosterone Undecanoate",
            "description": "Ultra-long-acting testosterone ester. Used for TRT with infrequent dosing (every 10-14 weeks). Brand: Nebido/Aveed.",
            "common_dose_range": "750-1000 mg every 10-14 weeks",
            "frequency": "Every 10-14 weeks",
            "timing": "In-office IM injection required",
            "half_life": "~20-21 days",
            "storage": "Store at room temperature.",
            "category": "Oil-Based Injectable",
            "notes": "Prescription only. Administered by healthcare professional. Typically 250mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 250
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Sustanon 250",
            "description": "Blend of 4 testosterone esters (propionate, phenylpropionate, isocaproate, decanoate). Provides fast and sustained release.",
            "common_dose_range": "250-500 mg/week",
            "frequency": "1-2x weekly",
            "timing": "Consistent schedule each week",
            "half_life": "~7-8 days (blend)",
            "storage": "Store at room temperature. Protect from light.",
            "category": "Oil-Based Injectable",
            "notes": "250mg/mL blend: 30mg propionate, 60mg phenylpropionate, 60mg isocaproate, 100mg decanoate.",
            "dose_unit": "mg",
            "typical_concentration": 250
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Trenbolone Acetate (Tren A)",
            "description": "Potent short-acting anabolic steroid. Highly androgenic with strong muscle-building and fat-burning properties.",
            "common_dose_range": "50-100 mg EOD",
            "frequency": "Every other day",
            "timing": "Consistent timing each injection day",
            "half_life": "~1-2 days",
            "storage": "Store at room temperature. Protect from light.",
            "category": "Oil-Based Injectable",
            "notes": "Very potent compound. Start low. May cause night sweats, insomnia, cardiovascular strain. Typically 100mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 100
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Trenbolone Enanthate (Tren E)",
            "description": "Long-acting trenbolone ester. Same potency as Tren A but requires less frequent injections.",
            "common_dose_range": "200-400 mg/week",
            "frequency": "1-2x weekly",
            "timing": "Consistent schedule each week",
            "half_life": "~5-7 days",
            "storage": "Store at room temperature. Protect from light.",
            "category": "Oil-Based Injectable",
            "notes": "Less injection frequency than acetate. Same side effect profile. Typically 200mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 200
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Nandrolone Decanoate (Deca)",
            "description": "Long-acting nandrolone ester. Promotes joint health, collagen synthesis, and lean mass. Used therapeutically and for performance.",
            "common_dose_range": "200-400 mg/week",
            "frequency": "1x weekly",
            "timing": "Same day each week",
            "half_life": "~6-12 days",
            "storage": "Store at room temperature.",
            "category": "Oil-Based Injectable",
            "notes": "Good for joint health. Often stacked with testosterone. Can cause progesterone-related sides. Typically 200-300mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 250
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Nandrolone Phenylpropionate (NPP)",
            "description": "Short-acting nandrolone ester. Same compound as Deca but faster acting with shorter half-life.",
            "common_dose_range": "100-200 mg EOD",
            "frequency": "Every other day or 3x weekly",
            "timing": "Consistent timing each injection day",
            "half_life": "~2-3 days",
            "storage": "Store at room temperature.",
            "category": "Oil-Based Injectable",
            "notes": "Faster onset than Deca. Easier to manage side effects due to shorter half-life. Typically 100mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 100
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Boldenone Undecylenate (EQ/Equipoise)",
            "description": "Long-acting anabolic steroid. Promotes lean muscle, vascularity, and appetite. Mild androgenic profile.",
            "common_dose_range": "300-600 mg/week",
            "frequency": "1-2x weekly",
            "timing": "Consistent schedule each week",
            "half_life": "~14 days",
            "storage": "Store at room temperature. Protect from light.",
            "category": "Oil-Based Injectable",
            "notes": "Very long detection time. Increases red blood cell count (monitor hematocrit). Typically 200-300mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 300
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Drostanolone Propionate (Masteron P)",
            "description": "Short-acting DHT-derived anabolic steroid. Known for hardening and drying effects. Anti-estrogenic properties.",
            "common_dose_range": "200-400 mg/week",
            "frequency": "Every other day or 3x weekly",
            "timing": "Consistent timing each injection day",
            "half_life": "~2 days",
            "storage": "Store at room temperature.",
            "category": "Oil-Based Injectable",
            "notes": "Best at lower body fat. Anti-estrogenic effects. Good for cutting cycles. Typically 100mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 100
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Drostanolone Enanthate (Masteron E)",
            "description": "Long-acting masteron ester. Same compound as Masteron P but with less frequent dosing required.",
            "common_dose_range": "200-400 mg/week",
            "frequency": "1-2x weekly",
            "timing": "Consistent schedule each week",
            "half_life": "~5-6 days",
            "storage": "Store at room temperature.",
            "category": "Oil-Based Injectable",
            "notes": "Less injection frequency than propionate. Same cosmetic and anti-estrogenic effects. Typically 200mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 200
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Methenolone Enanthate (Primobolan)",
            "description": "Mild, long-acting anabolic steroid. Low androgenic activity with minimal side effects. Popular for cutting.",
            "common_dose_range": "400-600 mg/week",
            "frequency": "1-2x weekly",
            "timing": "Consistent schedule each week",
            "half_life": "~5-7 days",
            "storage": "Store at room temperature.",
            "category": "Oil-Based Injectable",
            "notes": "Very mild. No aromatization. Often used by those sensitive to side effects. Typically 100mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 100
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Dihydroboldenone (DHB/1-Test Cyp)",
            "description": "Potent DHT-derived anabolic steroid. Strong anabolic effects with moderate androgenic activity.",
            "common_dose_range": "200-400 mg/week",
            "frequency": "1-2x weekly",
            "timing": "Consistent schedule each week",
            "half_life": "~5-6 days",
            "storage": "Store at room temperature.",
            "category": "Oil-Based Injectable",
            "notes": "Can cause significant PIP (post-injection pain). No aromatization. Typically 100mg/mL.",
            "dose_unit": "mg",
            "typical_concentration": 100
        }
    ]
    
    # Clear existing and insert new
    await db.peptides.delete_many({})
    await db.peptides.insert_many(peptides)
    
    return {"message": f"Seeded {len(peptides)} peptides", "count": len(peptides)}

# ============== PEPTIDE REQUEST ROUTES ==============

class PeptideRequest(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    user_name: str
    peptide_name: str
    description: Optional[str] = None
    common_dose_range: Optional[str] = None
    category: Optional[str] = None
    notes: Optional[str] = None
    status: str = "pending"  # pending, approved, rejected
    created_at: datetime = Field(default_factory=datetime.utcnow)

class PeptideRequestCreate(BaseModel):
    peptide_name: str
    description: Optional[str] = None
    common_dose_range: Optional[str] = None
    category: Optional[str] = None
    notes: Optional[str] = None

@api_router.post("/peptide-requests", response_model=PeptideRequest)
async def submit_peptide_request(
    request_data: PeptideRequestCreate,
    current_user: dict = Depends(get_current_user)
):
    """Submit a request to add a new peptide to the database"""
    # Check if peptide already exists
    existing = await db.peptides.find_one({
        "name": {"$regex": f"^{request_data.peptide_name}$", "$options": "i"}
    })
    if existing:
        raise HTTPException(status_code=400, detail="This peptide already exists in the database")
    
    # Check if there's already a pending request for this peptide
    pending = await db.peptide_requests.find_one({
        "peptide_name": {"$regex": f"^{request_data.peptide_name}$", "$options": "i"},
        "status": "pending"
    })
    if pending:
        raise HTTPException(status_code=400, detail="A request for this peptide is already pending")
    
    request = PeptideRequest(
        user_id=current_user["id"],
        user_name=current_user["display_name"],
        peptide_name=request_data.peptide_name,
        description=request_data.description,
        common_dose_range=request_data.common_dose_range,
        category=request_data.category,
        notes=request_data.notes
    )
    
    await db.peptide_requests.insert_one(request.dict())
    return request

@api_router.get("/peptide-requests")
async def get_peptide_requests(current_user: dict = Depends(get_current_user)):
    """Get all peptide requests (user sees their own, shows count of total pending)"""
    # Get user's own requests
    user_requests = await db.peptide_requests.find({
        "user_id": current_user["id"]
    }).sort("created_at", -1).to_list(100)
    
    # Get total pending count
    pending_count = await db.peptide_requests.count_documents({"status": "pending"})
    
    return {
        "my_requests": [PeptideRequest(**r) for r in user_requests],
        "total_pending": pending_count
    }

@api_router.get("/peptide-requests/all")
async def get_all_peptide_requests(current_user: dict = Depends(get_current_user)):
    """Get all pending peptide requests (for community view) - requestor identity hidden"""
    requests = await db.peptide_requests.find({
        "status": "pending"
    }).sort("created_at", -1).to_list(100)
    
    # Hide requestor identity for privacy - only show peptide info
    return [{
        "id": r["id"],
        "peptide_name": r["peptide_name"],
        "description": r.get("description"),
        "common_dose_range": r.get("common_dose_range"),
        "category": r.get("category"),
        "notes": r.get("notes"),
        "status": r["status"],
        "created_at": r["created_at"].isoformat() if isinstance(r["created_at"], datetime) else r["created_at"],
        "upvotes": r.get("upvotes", [])
    } for r in requests]

@api_router.post("/peptide-requests/{request_id}/upvote")
async def upvote_peptide_request(request_id: str, current_user: dict = Depends(get_current_user)):
    """Upvote a peptide request to show interest"""
    request = await db.peptide_requests.find_one({"id": request_id})
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    
    # Check if user already upvoted
    upvotes = request.get("upvotes", [])
    if current_user["id"] in upvotes:
        # Remove upvote
        upvotes.remove(current_user["id"])
    else:
        # Add upvote
        upvotes.append(current_user["id"])
    
    await db.peptide_requests.update_one(
        {"id": request_id},
        {"$set": {"upvotes": upvotes}}
    )
    
    return {"upvote_count": len(upvotes), "user_upvoted": current_user["id"] in upvotes}

# ============== ONBOARDING ROUTES ==============

@api_router.post("/auth/onboarding")
async def save_onboarding(data: OnboardingData, current_user: dict = Depends(get_current_user)):
    """Save onboarding peptide selections"""
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {
            "selected_peptides": data.selected_peptides,
            "interested_peptides": data.interested_peptides,
            "onboarding_completed": True
        }}
    )
    updated_user = await db.users.find_one({"id": current_user["id"]})
    return user_to_profile(updated_user)

@api_router.post("/auth/skip-onboarding")
async def skip_onboarding(current_user: dict = Depends(get_current_user)):
    """Skip onboarding"""
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"onboarding_completed": True}}
    )
    updated_user = await db.users.find_one({"id": current_user["id"]})
    return user_to_profile(updated_user)

# ============== PROFILE PICTURE ROUTES ==============

@api_router.put("/auth/profile-picture")
async def update_profile_picture(data: ProfilePictureUpdate, current_user: dict = Depends(get_current_user)):
    """Update user profile picture (base64)"""
    # Limit size to ~2MB base64
    if len(data.profile_picture) > 2_800_000:
        raise HTTPException(status_code=400, detail="Image too large. Max 2MB.")
    
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"profile_picture": data.profile_picture}}
    )
    updated_user = await db.users.find_one({"id": current_user["id"]})
    return user_to_profile(updated_user)

@api_router.delete("/auth/profile-picture")
async def remove_profile_picture(current_user: dict = Depends(get_current_user)):
    """Remove user profile picture"""
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"profile_picture": None}}
    )
    return {"success": True}

# ============== PUSH TOKEN ROUTES ==============

class PushTokenUpdate(BaseModel):
    push_token: str

@api_router.put("/auth/push-token")
async def register_push_token(data: PushTokenUpdate, current_user: dict = Depends(get_current_user)):
    """Register or update user's push notification token"""
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"push_token": data.push_token}}
    )
    return {"success": True}

@api_router.delete("/auth/push-token")
async def remove_push_token(current_user: dict = Depends(get_current_user)):
    """Remove user's push notification token"""
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"push_token": None}}
    )
    return {"success": True}

# ============== USER FRIENDS LIST (PUBLIC VIEW) ==============

@api_router.get("/users/{user_id}/friends")
async def get_user_friends(user_id: str, current_user: dict = Depends(get_current_user)):
    """Get a user's friends list (only if public or if viewer is the user themselves)"""
    target_user = await db.users.find_one({"id": user_id})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check if friends list is public or user is viewing their own
    is_self = current_user["id"] == user_id
    is_public = target_user.get("friends_list_public", False)
    
    # Check if viewer is a friend
    is_friend = False
    if not is_self:
        friendship = await db.friend_requests.find_one({
            "$or": [
                {"from_user_id": current_user["id"], "to_user_id": user_id, "status": "accepted"},
                {"from_user_id": user_id, "to_user_id": current_user["id"], "status": "accepted"}
            ]
        })
        is_friend = friendship is not None
    
    if not is_self and not is_public and not is_friend:
        return {"friends": [], "is_private": True, "count": 0}
    
    # Get friend IDs
    requests = await db.friend_requests.find({
        "$or": [
            {"from_user_id": user_id, "status": "accepted"},
            {"to_user_id": user_id, "status": "accepted"}
        ]
    }).to_list(1000)
    
    friend_ids = []
    for req in requests:
        if req["from_user_id"] == user_id:
            friend_ids.append(req["to_user_id"])
        else:
            friend_ids.append(req["from_user_id"])
    
    if not friend_ids:
        return {"friends": [], "is_private": False, "count": 0}
    
    friends = await db.users.find({"id": {"$in": friend_ids}}).to_list(1000)
    
    return {
        "friends": [{
            "id": f["id"],
            "display_name": f["display_name"],
            "profile_picture": f.get("profile_picture"),
            "current_streak": f.get("current_streak", 0),
        } for f in friends],
        "is_private": False,
        "count": len(friends)
    }

# ============== ROOT ROUTE ==============

@api_router.get("/")
async def root():
    return {"message": "PepTrack API v1.0", "status": "healthy"}

# ============== ANALYTICS ROUTES ==============

@api_router.get("/analytics/dose-history")
async def get_dose_history(
    start_date: str,
    end_date: str,
    current_user: dict = Depends(get_current_user)
):
    """Get daily dose counts for a date range"""
    doses = await db.doses.find({
        "user_id": current_user["id"],
        "scheduled_date": {"$gte": start_date, "$lte": end_date}
    }, {"scheduled_date": 1, "peptide_name": 1, "dose_mcg": 1, "_id": 0}).to_list(10000)

    # Group by date
    daily_counts: Dict[str, int] = {}
    peptide_counts: Dict[str, int] = {}
    for d in doses:
        date = d["scheduled_date"]
        daily_counts[date] = daily_counts.get(date, 0) + 1
        pname = d.get("peptide_name", "Unknown")
        peptide_counts[pname] = peptide_counts.get(pname, 0) + 1

    # Fill missing dates with 0
    from datetime import date as date_type
    start = datetime.strptime(start_date, "%Y-%m-%d").date()
    end = datetime.strptime(end_date, "%Y-%m-%d").date()
    filled = []
    current = start
    while current <= end:
        ds = current.strftime("%Y-%m-%d")
        filled.append({"date": ds, "count": daily_counts.get(ds, 0)})
        current += timedelta(days=1)

    # Get active protocols for expected daily count
    protocols = await db.protocols.find({
        "user_id": current_user["id"],
        "is_active": True
    }).to_list(100)
    expected_daily = sum(len(p.get("peptides", [])) for p in protocols) or 1

    total_doses = len(doses)
    total_days = (end - start).days + 1
    days_with_doses = sum(1 for d in filled if d["count"] > 0)
    adherence = round((days_with_doses / total_days) * 100, 1) if total_days > 0 else 0

    # Top peptides
    top_peptides = sorted(peptide_counts.items(), key=lambda x: x[1], reverse=True)[:5]

    # Best day of week
    dow_counts = [0] * 7
    dow_totals = [0] * 7
    for d in filled:
        dt = datetime.strptime(d["date"], "%Y-%m-%d")
        dow = dt.weekday()
        dow_totals[dow] += 1
        dow_counts[dow] += d["count"]
    dow_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    dow_avg = [round(dow_counts[i] / max(1, dow_totals[i]), 1) for i in range(7)]
    best_day_idx = dow_avg.index(max(dow_avg))

    return {
        "daily_data": filled,
        "summary": {
            "total_doses": total_doses,
            "total_days": total_days,
            "days_with_doses": days_with_doses,
            "adherence_percent": adherence,
            "expected_daily": expected_daily,
            "top_peptides": [{"name": n, "count": c} for n, c in top_peptides],
            "best_day": dow_names[best_day_idx],
            "doses_by_day_of_week": [{"day": dow_names[i], "avg": dow_avg[i]} for i in range(7)],
        }
    }

@api_router.get("/analytics/share-card")
async def get_share_card(
    period: str = "7d",
    current_user: dict = Depends(get_current_user)
):
    """Generate shareable stats for the user"""
    today = datetime.utcnow().date()
    if period == "7d":
        start = today - timedelta(days=6)
    elif period == "30d":
        start = today - timedelta(days=29)
    elif period == "90d":
        start = today - timedelta(days=89)
    else:
        start = today - timedelta(days=6)

    start_str = start.strftime("%Y-%m-%d")
    end_str = today.strftime("%Y-%m-%d")

    doses = await db.doses.count_documents({
        "user_id": current_user["id"],
        "scheduled_date": {"$gte": start_str, "$lte": end_str}
    })

    unique_dates = await db.doses.distinct("scheduled_date", {
        "user_id": current_user["id"],
        "scheduled_date": {"$gte": start_str, "$lte": end_str}
    })

    total_days = (today - start).days + 1
    adherence = round((len(unique_dates) / total_days) * 100, 1) if total_days > 0 else 0

    return {
        "display_name": current_user["display_name"],
        "period": period,
        "total_doses": doses,
        "active_days": len(unique_dates),
        "total_days": total_days,
        "adherence_percent": adherence,
        "current_streak": current_user.get("current_streak", 0),
        "longest_streak": current_user.get("longest_streak", 0),
    }

# ============== EXPORT ROUTES ==============

@api_router.get("/export/report")
async def export_report(
    start_date: str,
    end_date: str,
    current_user: dict = Depends(get_current_user)
):
    """Generate comprehensive report data for export/PDF generation"""
    
    # Get dose history
    doses = await db.doses.find({
        "user_id": current_user["id"],
        "scheduled_date": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).to_list(10000)
    
    # Get protocols
    protocols = await db.protocols.find({
        "user_id": current_user["id"]
    }, {"_id": 0}).to_list(100)
    
    # Get vials/inventory
    vials = await db.vials.find({
        "user_id": current_user["id"]
    }, {"_id": 0}).to_list(100)
    
    # Calculate statistics
    peptide_counts: Dict[str, int] = {}
    daily_counts: Dict[str, int] = {}
    for d in doses:
        pname = d.get("peptide_name", "Unknown")
        peptide_counts[pname] = peptide_counts.get(pname, 0) + 1
        date = d.get("scheduled_date", "")
        daily_counts[date] = daily_counts.get(date, 0) + 1
    
    # Cost summary
    total_cost = sum(v.get("cost", 0) or 0 for v in vials)
    cost_per_dose = total_cost / len(doses) if doses else 0
    
    # Days tracked
    unique_dates = set(d.get("scheduled_date") for d in doses)
    start = datetime.strptime(start_date, "%Y-%m-%d").date()
    end = datetime.strptime(end_date, "%Y-%m-%d").date()
    total_days = (end - start).days + 1
    adherence = round((len(unique_dates) / total_days) * 100, 1) if total_days > 0 else 0
    
    return {
        "report_generated": datetime.utcnow().isoformat(),
        "user": {
            "display_name": current_user["display_name"],
            "email": current_user["email"],
            "member_since": current_user.get("created_at", "").isoformat() if isinstance(current_user.get("created_at"), datetime) else str(current_user.get("created_at", "")),
            "current_streak": current_user.get("current_streak", 0),
            "longest_streak": current_user.get("longest_streak", 0),
            "total_doses_logged": current_user.get("total_doses_logged", 0),
        },
        "period": {
            "start_date": start_date,
            "end_date": end_date,
            "total_days": total_days,
        },
        "summary": {
            "total_doses": len(doses),
            "unique_days_tracked": len(unique_dates),
            "adherence_percent": adherence,
            "total_cost": round(total_cost, 2),
            "cost_per_dose": round(cost_per_dose, 2),
        },
        "peptide_breakdown": [
            {"name": name, "count": count, "percentage": round(count / len(doses) * 100, 1) if doses else 0}
            for name, count in sorted(peptide_counts.items(), key=lambda x: x[1], reverse=True)
        ],
        "daily_data": [
            {"date": date, "doses": count}
            for date, count in sorted(daily_counts.items())
        ],
        "protocols": [{
            "name": p.get("name", ""),
            "is_active": p.get("is_active", True),
            "peptides_count": len(p.get("peptides", [])),
        } for p in protocols],
        "inventory": [{
            "peptide_name": v.get("peptide_name", ""),
            "remaining_mg": v.get("remaining_amount_mg", 0),
            "total_mg": v.get("total_amount_mg", 0),
            "cost": v.get("cost", 0),
        } for v in vials if v.get("is_active", True)],
    }

@api_router.get("/export/doses-csv")
async def export_doses_csv(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Export dose logs as CSV-ready data"""
    query = {"user_id": current_user["id"]}
    if start_date and end_date:
        query["scheduled_date"] = {"$gte": start_date, "$lte": end_date}
    
    doses = await db.doses.find(query, {"_id": 0}).sort("logged_at", -1).to_list(10000)
    
    # Format for CSV
    csv_data = []
    for d in doses:
        csv_data.append({
            "date": d.get("scheduled_date", ""),
            "time": d.get("logged_at", "").strftime("%H:%M") if isinstance(d.get("logged_at"), datetime) else "",
            "peptide": d.get("peptide_name", ""),
            "dose_mcg": d.get("dose_mcg", 0),
            "notes": d.get("notes", "") or "",
            "photo": "Yes" if d.get("photo_url") else "No",
        })
    
    return {
        "filename": f"peptrack_doses_{start_date or 'all'}_{end_date or 'all'}.csv",
        "columns": ["date", "time", "peptide", "dose_mcg", "notes", "photo"],
        "data": csv_data,
        "total_records": len(csv_data),
    }

# ============== REMINDER PREFERENCES ROUTES ==============

@api_router.get("/reminders")
async def get_reminders(current_user: dict = Depends(get_current_user)):
    """Get user's reminder settings"""
    reminders = await db.reminders.find(
        {"user_id": current_user["id"]},
        {"_id": 0}
    ).to_list(100)
    return reminders

@api_router.put("/reminders")
async def update_reminders(
    reminders: List[Dict[str, Any]],
    current_user: dict = Depends(get_current_user)
):
    """Save user's reminder settings (bulk upsert)"""
    await db.reminders.delete_many({"user_id": current_user["id"]})
    if reminders:
        docs = []
        for r in reminders:
            docs.append({
                "user_id": current_user["id"],
                "peptide_id": r.get("peptide_id", ""),
                "peptide_name": r.get("peptide_name", ""),
                "time": r.get("time", "08:00"),
                "enabled": r.get("enabled", True),
                "updated_at": datetime.utcnow().isoformat()
            })
        await db.reminders.insert_many(docs)
    return {"success": True, "count": len(reminders)}

# ========== CYCLE BUILDER ==========

class CycleCompound(BaseModel):
    compound_id: str
    compound_name: str
    dose_amount: float
    dose_unit: str = "mg"
    frequency: str  # daily, eod, e3d, 2x_weekly, weekly
    concentration: float = 0
    start_week: int = 1
    end_week: int = 12

class CycleCreate(BaseModel):
    name: str
    compounds: List[CycleCompound]
    duration_weeks: int = 12
    start_date: Optional[str] = None
    notes: Optional[str] = None

class CycleUpdate(BaseModel):
    name: Optional[str] = None
    compounds: Optional[List[CycleCompound]] = None
    duration_weeks: Optional[int] = None
    start_date: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None

@api_router.post("/cycles")
async def create_cycle(cycle: CycleCreate, current_user: dict = Depends(get_current_user)):
    cycle_doc = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "name": cycle.name,
        "compounds": [c.dict() for c in cycle.compounds],
        "duration_weeks": cycle.duration_weeks,
        "start_date": cycle.start_date or datetime.now().strftime("%Y-%m-%d"),
        "notes": cycle.notes,
        "is_active": True,
        "created_at": datetime.now().isoformat(),
    }
    await db.cycles.insert_one(cycle_doc)
    cycle_doc.pop("_id", None)
    return cycle_doc

@api_router.get("/cycles")
async def get_cycles(current_user: dict = Depends(get_current_user)):
    cycles = await db.cycles.find(
        {"user_id": current_user["id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return cycles

@api_router.get("/cycles/{cycle_id}")
async def get_cycle(cycle_id: str, current_user: dict = Depends(get_current_user)):
    cycle = await db.cycles.find_one(
        {"id": cycle_id, "user_id": current_user["id"]}, {"_id": 0}
    )
    if not cycle:
        raise HTTPException(status_code=404, detail="Cycle not found")
    return cycle

@api_router.put("/cycles/{cycle_id}")
async def update_cycle(cycle_id: str, updates: CycleUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in updates.dict().items() if v is not None}
    if "compounds" in update_data:
        update_data["compounds"] = [c.dict() if hasattr(c, 'dict') else c for c in update_data["compounds"]]
    if not update_data:
        raise HTTPException(status_code=400, detail="No updates provided")
    result = await db.cycles.update_one(
        {"id": cycle_id, "user_id": current_user["id"]},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Cycle not found")
    cycle = await db.cycles.find_one({"id": cycle_id}, {"_id": 0})
    return cycle

@api_router.delete("/cycles/{cycle_id}")
async def delete_cycle(cycle_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.cycles.delete_one(
        {"id": cycle_id, "user_id": current_user["id"]}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Cycle not found")
    return {"message": "Cycle deleted"}

# ============== WIDGET DATA & MANUAL REMINDERS ==============

class ManualReminder(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    peptide_id: Optional[str] = None
    peptide_name: str
    dose_mcg: float
    dose_unit: str = "mcg"
    reminder_time: str  # HH:MM format
    days_of_week: List[int] = [0, 1, 2, 3, 4, 5, 6]  # 0=Monday, 6=Sunday
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ManualReminderCreate(BaseModel):
    peptide_id: Optional[str] = None
    peptide_name: str
    dose_mcg: float
    dose_unit: str = "mcg"
    reminder_time: str  # HH:MM format
    days_of_week: List[int] = [0, 1, 2, 3, 4, 5, 6]

class ManualReminderUpdate(BaseModel):
    peptide_name: Optional[str] = None
    dose_mcg: Optional[float] = None
    dose_unit: Optional[str] = None
    reminder_time: Optional[str] = None
    days_of_week: Optional[List[int]] = None
    is_active: Optional[bool] = None

class WidgetData(BaseModel):
    next_dose: Optional[dict] = None
    upcoming_doses: List[dict] = []
    current_streak: int = 0
    doses_completed_today: int = 0
    doses_remaining_today: int = 0
    last_updated: str

@api_router.get("/reminders/manual", response_model=List[ManualReminder])
async def get_manual_reminders(current_user: dict = Depends(get_current_user)):
    """Get all manual reminders for current user"""
    reminders = await db.manual_reminders.find({"user_id": current_user["id"]}).to_list(100)
    return [ManualReminder(**r) for r in reminders]

@api_router.post("/reminders/manual", response_model=ManualReminder)
async def create_manual_reminder(reminder_data: ManualReminderCreate, current_user: dict = Depends(get_current_user)):
    """Create a new manual reminder"""
    reminder = ManualReminder(
        user_id=current_user["id"],
        peptide_id=reminder_data.peptide_id,
        peptide_name=reminder_data.peptide_name,
        dose_mcg=reminder_data.dose_mcg,
        dose_unit=reminder_data.dose_unit,
        reminder_time=reminder_data.reminder_time,
        days_of_week=reminder_data.days_of_week
    )
    await db.manual_reminders.insert_one(reminder.dict())
    return reminder

@api_router.put("/reminders/manual/{reminder_id}", response_model=ManualReminder)
async def update_manual_reminder(
    reminder_id: str, 
    reminder_data: ManualReminderUpdate, 
    current_user: dict = Depends(get_current_user)
):
    """Update a manual reminder"""
    reminder = await db.manual_reminders.find_one({"id": reminder_id, "user_id": current_user["id"]})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    update_fields = {k: v for k, v in reminder_data.dict().items() if v is not None}
    if update_fields:
        await db.manual_reminders.update_one({"id": reminder_id}, {"$set": update_fields})
    
    updated = await db.manual_reminders.find_one({"id": reminder_id})
    return ManualReminder(**updated)

@api_router.delete("/reminders/manual/{reminder_id}")
async def delete_manual_reminder(reminder_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a manual reminder"""
    result = await db.manual_reminders.delete_one({"id": reminder_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Reminder not found")
    return {"success": True}

@api_router.get("/widget/data")
async def get_widget_data(current_user: dict = Depends(get_current_user)):
    """Get data for the iOS widget - combines protocol schedules and manual reminders"""
    today = datetime.utcnow()
    today_str = today.strftime("%Y-%m-%d")
    day_of_week = today.weekday()  # 0 = Monday
    current_time = today.strftime("%H:%M")
    
    upcoming_doses = []
    
    # 1. Get scheduled doses from active protocols
    protocols = await db.protocols.find({
        "user_id": current_user["id"],
        "is_active": True
    }).to_list(100)
    
    # Get today's logged doses
    logged_today = await db.doses.find({
        "user_id": current_user["id"],
        "scheduled_date": today_str
    }).to_list(100)
    logged_peptide_ids = set(d["peptide_id"] for d in logged_today)
    
    for protocol in protocols:
        for peptide in protocol.get("peptides", []):
            schedule = peptide.get("schedule_type", "daily")
            is_due = False
            
            if schedule == "daily":
                is_due = True
            elif schedule == "eod":
                is_due = today.day % 2 == 1
            elif schedule == "5on2off":
                is_due = day_of_week < 5
            elif schedule == "weekly":
                is_due = day_of_week == 0
            elif schedule == "custom":
                custom_days = peptide.get("custom_days", [])
                is_due = day_of_week in custom_days
            
            if is_due:
                reminder_time = peptide.get("reminder_time", "09:00")
                is_logged = peptide["peptide_id"] in logged_peptide_ids
                
                upcoming_doses.append({
                    "source": "protocol",
                    "protocol_id": protocol["id"],
                    "protocol_name": protocol["name"],
                    "peptide_id": peptide["peptide_id"],
                    "peptide_name": peptide["peptide_name"],
                    "dose_mcg": peptide["dose_mcg"],
                    "dose_unit": "mcg",
                    "reminder_time": reminder_time,
                    "is_logged": is_logged,
                    "scheduled_datetime": f"{today_str}T{reminder_time}:00"
                })
    
    # 2. Get manual reminders for today
    manual_reminders = await db.manual_reminders.find({
        "user_id": current_user["id"],
        "is_active": True,
        "days_of_week": day_of_week
    }).to_list(100)
    
    for reminder in manual_reminders:
        # Check if this manual reminder has been logged today
        is_logged = any(
            d.get("peptide_name") == reminder["peptide_name"] and 
            d.get("scheduled_date") == today_str
            for d in logged_today
        )
        
        upcoming_doses.append({
            "source": "manual",
            "reminder_id": reminder["id"],
            "peptide_id": reminder.get("peptide_id"),
            "peptide_name": reminder["peptide_name"],
            "dose_mcg": reminder["dose_mcg"],
            "dose_unit": reminder.get("dose_unit", "mcg"),
            "reminder_time": reminder["reminder_time"],
            "is_logged": is_logged,
            "scheduled_datetime": f"{today_str}T{reminder['reminder_time']}:00"
        })
    
    # Sort by reminder time
    upcoming_doses.sort(key=lambda x: x["reminder_time"])
    
    # Find next due dose (not logged and time hasn't passed or just the next one)
    next_dose = None
    for dose in upcoming_doses:
        if not dose["is_logged"]:
            # Check if time hasn't passed yet, or get the first unlogged one
            if dose["reminder_time"] >= current_time or next_dose is None:
                next_dose = dose
                if dose["reminder_time"] >= current_time:
                    break
    
    # If all doses for today are logged, check tomorrow's schedule
    if not next_dose and all(d["is_logged"] for d in upcoming_doses):
        tomorrow = today + timedelta(days=1)
        tomorrow_str = tomorrow.strftime("%Y-%m-%d")
        tomorrow_dow = tomorrow.weekday()
        
        # Check protocols for tomorrow
        for protocol in protocols:
            for peptide in protocol.get("peptides", []):
                schedule = peptide.get("schedule_type", "daily")
                is_due = False
                
                if schedule == "daily":
                    is_due = True
                elif schedule == "eod":
                    is_due = tomorrow.day % 2 == 1
                elif schedule == "5on2off":
                    is_due = tomorrow_dow < 5
                elif schedule == "weekly":
                    is_due = tomorrow_dow == 0
                elif schedule == "custom":
                    custom_days = peptide.get("custom_days", [])
                    is_due = tomorrow_dow in custom_days
                
                if is_due:
                    reminder_time = peptide.get("reminder_time", "09:00")
                    next_dose = {
                        "source": "protocol",
                        "protocol_id": protocol["id"],
                        "protocol_name": protocol["name"],
                        "peptide_id": peptide["peptide_id"],
                        "peptide_name": peptide["peptide_name"],
                        "dose_mcg": peptide["dose_mcg"],
                        "dose_unit": "mcg",
                        "reminder_time": reminder_time,
                        "is_logged": False,
                        "scheduled_datetime": f"{tomorrow_str}T{reminder_time}:00"
                    }
                    break
            if next_dose:
                break
    
    # Calculate stats
    doses_completed_today = len([d for d in upcoming_doses if d["is_logged"]])
    doses_remaining_today = len([d for d in upcoming_doses if not d["is_logged"]])
    
    return WidgetData(
        next_dose=next_dose,
        upcoming_doses=upcoming_doses,
        current_streak=current_user.get("current_streak", 0),
        doses_completed_today=doses_completed_today,
        doses_remaining_today=doses_remaining_today,
        last_updated=datetime.utcnow().isoformat()
    )

@api_router.get("/widget/next-dose")
async def get_next_dose(current_user: dict = Depends(get_current_user)):
    """Lightweight endpoint for widget - returns only next dose info"""
    widget_data = await get_widget_data(current_user)
    return {
        "next_dose": widget_data.next_dose,
        "current_streak": widget_data.current_streak,
        "doses_remaining_today": widget_data.doses_remaining_today,
        "last_updated": widget_data.last_updated
    }

# ============== INJECTION SITE TRACKER ==============

class InjectionSite(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    site_name: str  # e.g., "Left Deltoid", "Right Glute", "Abdomen Left"
    body_area: str  # e.g., "arm", "glute", "abdomen", "thigh"
    last_used: Optional[str] = None
    use_count: int = 0
    notes: Optional[str] = None

class InjectionLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    dose_id: Optional[str] = None
    peptide_name: str
    site_name: str
    body_area: str
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    notes: Optional[str] = None

INJECTION_SITES = [
    {"site_name": "Left Deltoid", "body_area": "arm"},
    {"site_name": "Right Deltoid", "body_area": "arm"},
    {"site_name": "Left Glute", "body_area": "glute"},
    {"site_name": "Right Glute", "body_area": "glute"},
    {"site_name": "Abdomen Left", "body_area": "abdomen"},
    {"site_name": "Abdomen Right", "body_area": "abdomen"},
    {"site_name": "Abdomen Center", "body_area": "abdomen"},
    {"site_name": "Left Thigh", "body_area": "thigh"},
    {"site_name": "Right Thigh", "body_area": "thigh"},
    {"site_name": "Left Tricep", "body_area": "arm"},
    {"site_name": "Right Tricep", "body_area": "arm"},
]

@api_router.get("/injection-sites")
async def get_injection_sites(current_user: dict = Depends(get_current_user)):
    """Get all injection sites with usage stats for the user"""
    sites = await db.injection_sites.find({"user_id": current_user["id"]}).to_list(100)
    
    if not sites:
        # Initialize default sites for the user
        for site in INJECTION_SITES:
            new_site = InjectionSite(
                user_id=current_user["id"],
                site_name=site["site_name"],
                body_area=site["body_area"]
            )
            await db.injection_sites.insert_one(new_site.dict())
        sites = await db.injection_sites.find({"user_id": current_user["id"]}).to_list(100)
    
    # Get recommended site (least recently used)
    sorted_sites = sorted(sites, key=lambda x: (x.get("last_used") or "0000-00-00", x.get("use_count", 0)))
    recommended = sorted_sites[0]["site_name"] if sorted_sites else None
    
    return {
        "sites": [{k: v for k, v in s.items() if k != "_id"} for s in sites],
        "recommended_site": recommended
    }

@api_router.post("/injection-sites/log")
async def log_injection_site(
    data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Log an injection at a specific site"""
    log = InjectionLog(
        user_id=current_user["id"],
        dose_id=data.get("dose_id"),
        peptide_name=data["peptide_name"],
        site_name=data["site_name"],
        body_area=data["body_area"],
        notes=data.get("notes")
    )
    await db.injection_logs.insert_one(log.dict())
    
    # Update site stats
    await db.injection_sites.update_one(
        {"user_id": current_user["id"], "site_name": data["site_name"]},
        {"$set": {"last_used": log.timestamp}, "$inc": {"use_count": 1}}
    )
    
    return {"success": True, "log_id": log.id}

@api_router.get("/injection-sites/history")
async def get_injection_history(
    limit: int = 30,
    current_user: dict = Depends(get_current_user)
):
    """Get recent injection history"""
    logs = await db.injection_logs.find(
        {"user_id": current_user["id"]}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    return [{k: v for k, v in log.items() if k != "_id"} for log in logs]

# ============== SIDE EFFECTS LOGGER ==============

class SideEffect(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    peptide_name: Optional[str] = None
    dose_id: Optional[str] = None
    effect_type: str  # e.g., "nausea", "headache", "fatigue", "injection_pain"
    severity: int = 1  # 1-5 scale
    description: Optional[str] = None
    onset_time: str  # When the effect started
    duration_minutes: Optional[int] = None
    resolved: bool = False
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())

COMMON_SIDE_EFFECTS = [
    "Injection Site Pain",
    "Injection Site Redness",
    "Nausea",
    "Headache",
    "Fatigue",
    "Dizziness",
    "Flushing",
    "Increased Hunger",
    "Water Retention",
    "Muscle Pain",
    "Joint Pain",
    "Insomnia",
    "Vivid Dreams",
    "Increased Heart Rate",
    "Tingling/Numbness",
    "Other"
]

@api_router.get("/side-effects/types")
async def get_side_effect_types():
    """Get list of common side effect types"""
    return {"types": COMMON_SIDE_EFFECTS}

@api_router.post("/side-effects")
async def log_side_effect(
    data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Log a side effect"""
    effect = SideEffect(
        user_id=current_user["id"],
        peptide_name=data.get("peptide_name"),
        dose_id=data.get("dose_id"),
        effect_type=data["effect_type"],
        severity=data.get("severity", 1),
        description=data.get("description"),
        onset_time=data.get("onset_time", datetime.utcnow().isoformat()),
        duration_minutes=data.get("duration_minutes"),
        resolved=data.get("resolved", False)
    )
    await db.side_effects.insert_one(effect.dict())
    return {"success": True, "id": effect.id}

@api_router.get("/side-effects")
async def get_side_effects(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get all side effects for the user"""
    query = {"user_id": current_user["id"]}
    if start_date:
        query["onset_time"] = {"$gte": start_date}
    if end_date:
        query.setdefault("onset_time", {})["$lte"] = end_date
    
    effects = await db.side_effects.find(query).sort("onset_time", -1).to_list(500)
    return [{k: v for k, v in e.items() if k != "_id"} for e in effects]

@api_router.put("/side-effects/{effect_id}")
async def update_side_effect(
    effect_id: str,
    data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Update a side effect (e.g., mark as resolved)"""
    update_fields = {k: v for k, v in data.items() if v is not None}
    result = await db.side_effects.update_one(
        {"id": effect_id, "user_id": current_user["id"]},
        {"$set": update_fields}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Side effect not found")
    return {"success": True}

@api_router.delete("/side-effects/{effect_id}")
async def delete_side_effect(
    effect_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Delete a side effect"""
    result = await db.side_effects.delete_one({"id": effect_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Side effect not found")
    return {"success": True}

# ============== BLOOD WORK TRACKER ==============

class BloodWorkResult(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    test_date: str
    lab_name: Optional[str] = None
    markers: List[dict]  # [{name, value, unit, reference_range, status}]
    notes: Optional[str] = None
    photo_url: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())

COMMON_BLOOD_MARKERS = [
    {"name": "Testosterone (Total)", "unit": "ng/dL", "reference_range": "300-1000"},
    {"name": "Testosterone (Free)", "unit": "pg/mL", "reference_range": "9-30"},
    {"name": "Estradiol (E2)", "unit": "pg/mL", "reference_range": "10-40"},
    {"name": "IGF-1", "unit": "ng/mL", "reference_range": "115-307"},
    {"name": "GH (Growth Hormone)", "unit": "ng/mL", "reference_range": "0.4-10"},
    {"name": "LH", "unit": "mIU/mL", "reference_range": "1.7-8.6"},
    {"name": "FSH", "unit": "mIU/mL", "reference_range": "1.5-12.4"},
    {"name": "Prolactin", "unit": "ng/mL", "reference_range": "4-15"},
    {"name": "TSH", "unit": "mIU/L", "reference_range": "0.4-4.0"},
    {"name": "HbA1c", "unit": "%", "reference_range": "4.0-5.6"},
    {"name": "Fasting Glucose", "unit": "mg/dL", "reference_range": "70-100"},
    {"name": "Insulin", "unit": "uIU/mL", "reference_range": "2.6-24.9"},
    {"name": "Hemoglobin", "unit": "g/dL", "reference_range": "13.5-17.5"},
    {"name": "Hematocrit", "unit": "%", "reference_range": "38.3-48.6"},
    {"name": "PSA", "unit": "ng/mL", "reference_range": "0-4.0"},
    {"name": "ALT", "unit": "U/L", "reference_range": "7-56"},
    {"name": "AST", "unit": "U/L", "reference_range": "10-40"},
    {"name": "Creatinine", "unit": "mg/dL", "reference_range": "0.7-1.3"},
    {"name": "eGFR", "unit": "mL/min", "reference_range": ">60"},
    {"name": "Total Cholesterol", "unit": "mg/dL", "reference_range": "<200"},
    {"name": "LDL", "unit": "mg/dL", "reference_range": "<100"},
    {"name": "HDL", "unit": "mg/dL", "reference_range": ">40"},
    {"name": "Triglycerides", "unit": "mg/dL", "reference_range": "<150"},
]

@api_router.get("/bloodwork/markers")
async def get_blood_markers():
    """Get list of common blood work markers"""
    return {"markers": COMMON_BLOOD_MARKERS}

@api_router.post("/bloodwork")
async def add_bloodwork(
    data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Add blood work results"""
    result = BloodWorkResult(
        user_id=current_user["id"],
        test_date=data["test_date"],
        lab_name=data.get("lab_name"),
        markers=data["markers"],
        notes=data.get("notes"),
        photo_url=data.get("photo_url")
    )
    await db.bloodwork.insert_one(result.dict())
    return {"success": True, "id": result.id}

@api_router.get("/bloodwork")
async def get_bloodwork(
    current_user: dict = Depends(get_current_user)
):
    """Get all blood work results for the user"""
    results = await db.bloodwork.find({"user_id": current_user["id"]}).sort("test_date", -1).to_list(100)
    return [{k: v for k, v in r.items() if k != "_id"} for r in results]

@api_router.get("/bloodwork/{result_id}")
async def get_bloodwork_detail(
    result_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get specific blood work result"""
    result = await db.bloodwork.find_one({"id": result_id, "user_id": current_user["id"]})
    if not result:
        raise HTTPException(status_code=404, detail="Blood work not found")
    return {k: v for k, v in result.items() if k != "_id"}

@api_router.put("/bloodwork/{result_id}")
async def update_bloodwork(
    result_id: str,
    data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Update blood work result"""
    update_fields = {k: v for k, v in data.items() if v is not None}
    result = await db.bloodwork.update_one(
        {"id": result_id, "user_id": current_user["id"]},
        {"$set": update_fields}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Blood work not found")
    return {"success": True}

@api_router.delete("/bloodwork/{result_id}")
async def delete_bloodwork(
    result_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Delete blood work result"""
    result = await db.bloodwork.delete_one({"id": result_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Blood work not found")
    return {"success": True}

@api_router.get("/bloodwork/trends/{marker_name}")
async def get_marker_trends(
    marker_name: str,
    current_user: dict = Depends(get_current_user)
):
    """Get trends for a specific marker over time"""
    results = await db.bloodwork.find({"user_id": current_user["id"]}).sort("test_date", 1).to_list(100)
    
    trends = []
    for result in results:
        for marker in result.get("markers", []):
            if marker.get("name") == marker_name:
                trends.append({
                    "date": result["test_date"],
                    "value": marker.get("value"),
                    "unit": marker.get("unit"),
                    "reference_range": marker.get("reference_range")
                })
                break
    
    return {"marker": marker_name, "trends": trends}

# ============== AI INSIGHTS ==============

@api_router.get("/insights")
async def get_insights(current_user: dict = Depends(get_current_user)):
    """Generate AI-powered insights based on user data"""
    today = datetime.utcnow()
    week_ago = today - timedelta(days=7)
    month_ago = today - timedelta(days=30)
    
    # Gather data
    doses_week = await db.doses.find({
        "user_id": current_user["id"],
        "scheduled_date": {"$gte": week_ago.strftime("%Y-%m-%d")}
    }).to_list(500)
    
    doses_month = await db.doses.find({
        "user_id": current_user["id"],
        "scheduled_date": {"$gte": month_ago.strftime("%Y-%m-%d")}
    }).to_list(500)
    
    side_effects = await db.side_effects.find({
        "user_id": current_user["id"],
        "onset_time": {"$gte": month_ago.isoformat()}
    }).to_list(100)
    
    protocols = await db.protocols.find({
        "user_id": current_user["id"],
        "is_active": True
    }).to_list(50)
    
    injection_logs = await db.injection_logs.find({
        "user_id": current_user["id"]
    }).sort("timestamp", -1).limit(20).to_list(20)
    
    insights = []
    
    # Adherence insights
    if len(doses_week) > 0:
        active_peptides = set()
        for p in protocols:
            for pep in p.get("peptides", []):
                active_peptides.add(pep.get("peptide_name"))
        
        expected_doses = len(active_peptides) * 7  # Rough estimate
        adherence = min(100, (len(doses_week) / max(expected_doses, 1)) * 100)
        
        if adherence >= 90:
            insights.append({
                "type": "success",
                "icon": "trophy",
                "title": "Excellent Adherence!",
                "message": f"You've maintained {adherence:.0f}% adherence this week. Keep up the great work!",
                "priority": 1
            })
        elif adherence < 50:
            insights.append({
                "type": "warning",
                "icon": "alert-circle",
                "title": "Adherence Alert",
                "message": f"Your adherence is at {adherence:.0f}% this week. Try setting reminders to stay on track.",
                "priority": 2
            })
    
    # Injection site rotation insight
    if injection_logs:
        recent_sites = [log.get("site_name") for log in injection_logs[:10]]
        unique_sites = len(set(recent_sites))
        
        if unique_sites < 3 and len(recent_sites) >= 5:
            insights.append({
                "type": "tip",
                "icon": "body",
                "title": "Rotate Injection Sites",
                "message": "You've been using the same few injection sites. Rotating helps prevent tissue damage and improves absorption.",
                "priority": 2
            })
    
    # Side effects correlation insight
    if side_effects:
        peptide_effects = {}
        for effect in side_effects:
            pep = effect.get("peptide_name", "Unknown")
            if pep not in peptide_effects:
                peptide_effects[pep] = []
            peptide_effects[pep].append(effect)
        
        for pep, effects in peptide_effects.items():
            if len(effects) >= 3:
                avg_severity = sum(e.get("severity", 1) for e in effects) / len(effects)
                if avg_severity >= 3:
                    insights.append({
                        "type": "caution",
                        "icon": "medical",
                        "title": f"Side Effects Pattern Detected",
                        "message": f"You've logged {len(effects)} side effects with {pep}. Consider discussing with your healthcare provider.",
                        "priority": 1
                    })
    
    # Timing consistency insight
    if doses_month:
        dose_times = []
        for dose in doses_month:
            if dose.get("timestamp"):
                try:
                    dt = datetime.fromisoformat(dose["timestamp"].replace("Z", "+00:00"))
                    dose_times.append(dt.hour)
                except:
                    pass
        
        if len(dose_times) >= 10:
            avg_hour = sum(dose_times) / len(dose_times)
            variance = sum((h - avg_hour) ** 2 for h in dose_times) / len(dose_times)
            
            if variance > 16:  # High variance in timing
                insights.append({
                    "type": "tip",
                    "icon": "time",
                    "title": "Timing Consistency",
                    "message": "Your dosing times vary significantly. Consistent timing can improve results.",
                    "priority": 3
                })
    
    # Protocol duration insight
    for protocol in protocols:
        start_date = protocol.get("start_date")
        if start_date:
            try:
                start = datetime.strptime(start_date, "%Y-%m-%d")
                days_active = (today - start).days
                
                if days_active == 7:
                    insights.append({
                        "type": "milestone",
                        "icon": "flag",
                        "title": "1 Week Milestone!",
                        "message": f"You've completed your first week on '{protocol.get('name')}'!",
                        "priority": 2
                    })
                elif days_active == 30:
                    insights.append({
                        "type": "milestone",
                        "icon": "ribbon",
                        "title": "1 Month Milestone!",
                        "message": f"Congratulations! One month on '{protocol.get('name')}'!",
                        "priority": 1
                    })
            except:
                pass
    
    # Sort by priority
    insights.sort(key=lambda x: x.get("priority", 5))
    
    return {
        "insights": insights,
        "generated_at": datetime.utcnow().isoformat()
    }

# ============== PROGRESS PHOTOS ==============

@api_router.get("/progress-photos")
async def get_progress_photos(
    limit: int = 50,
    current_user: dict = Depends(get_current_user)
):
    """Get all dose photos as a progress timeline"""
    doses = await db.doses.find({
        "user_id": current_user["id"],
        "photo_url": {"$exists": True, "$ne": None, "$ne": ""}
    }).sort("scheduled_date", -1).limit(limit).to_list(limit)
    
    photos = []
    for dose in doses:
        photos.append({
            "id": dose.get("id"),
            "photo_url": dose.get("photo_url"),
            "peptide_name": dose.get("peptide_name"),
            "dose_mcg": dose.get("dose_mcg"),
            "date": dose.get("scheduled_date"),
            "timestamp": dose.get("timestamp")
        })
    
    return {"photos": photos}

# ========== HEALTH ==========

@api_router.get("/health")
async def health():
    return {"status": "healthy", "database": "connected"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    # Seed peptides on startup if database is empty
    count = await db.peptides.count_documents({})
    if count == 0:
        logger.info("Seeding peptide database...")
        await seed_peptides()
        logger.info("Peptide database seeded!")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
