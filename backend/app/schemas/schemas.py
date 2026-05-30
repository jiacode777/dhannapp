from pydantic import BaseModel, EmailStr, field_validator, ConfigDict
from typing import List, Optional
from datetime import datetime
from app.models.models import SampleStatus, InvoiceStatus

# --- AUTH SCHEMAS ---
class UserLogin(BaseModel):
    username: str
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    role: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

# Client Schemas
class ClientBase(BaseModel):
    name: str
    phone: str
    email: Optional[EmailStr] = None
    company: Optional[str] = None

class ClientCreate(ClientBase):
    @field_validator('name')
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError('Name cannot be empty')
        return v

class ClientOut(ClientBase):
    id: int
    created_at: datetime
    balance: float = 0.0
    status: str = "Settled" # Settled/Outstanding
    model_config = ConfigDict(from_attributes=True)

# Invoice Schemas
class InvoiceCreate(BaseModel):
    client_id: int
    amount: float
    sample_id: Optional[int] = None
    recipient_name: Optional[str] = None
    recipient_phone: Optional[str] = None
    recipient_address: Optional[str] = None
    invoice_id: Optional[str] = None # For manual override
    created_at: Optional[datetime] = None # For custom date

    @field_validator('amount')
    @classmethod
    def amount_must_be_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError('Invoice amount must be greater than 0')
        return v

class InvoiceItem(BaseModel):
    name: str
    price: float

class InvoiceOut(BaseModel):
    id: int
    invoice_id: str
    client_id: int
    client_name: str
    amount: float
    sample_id: Optional[int] = None
    status: InvoiceStatus
    recipient_name: Optional[str] = None
    recipient_phone: Optional[str] = None
    recipient_address: Optional[str] = None
    created_at: datetime
    items: List[InvoiceItem] = []
    model_config = ConfigDict(from_attributes=True)

# Payment Schemas
class PaymentCreate(BaseModel):
    client_id: int
    amount: float
    method: str
    invoice_id: Optional[int] = None

    @field_validator('amount')
    @classmethod
    def amount_must_be_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError('Payment amount must be greater than 0')
        return v

class PaymentOut(BaseModel):
    id: int
    payment_id: str
    client_name: str
    amount: float
    method: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

# Ledger Entry Schema (Double-entry style)
class LedgerEntryOut(BaseModel):
    id: int
    date: datetime
    description: Optional[str] = None
    debit: float
    credit: float
    balance: float
    model_config = ConfigDict(from_attributes=True)

# Balance Summary Schema
class BalanceSummary(BaseModel):
    client_id: int
    client_name: str
    total_debit: float
    total_credit: float
    balance: float
    status: str # Settled/Outstanding
    model_config = ConfigDict(from_attributes=True)

# Dashboard Schema
class DashboardOut(BaseModel):
    total_receivable: float
    total_collected: float
    total_invoiced: float
    clients_with_dues: int
    model_config = ConfigDict(from_attributes=True)

# Existing Sample/Test Schemas
class TestBase(BaseModel):
    name: str
    price: float

class TestCreate(TestBase):
    pass

class TestOut(TestBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

class SampleBase(BaseModel):
    sample_name: str
    client_id: int
    status: SampleStatus = SampleStatus.RECEIVED

class SampleCreate(SampleBase):
    test_ids: List[int]

class SampleOut(SampleBase):
    id: int
    sample_id: str
    created_at: datetime
    tests: List[TestOut]
    model_config = ConfigDict(from_attributes=True)

# System Setting Schemas
class SystemSettingBase(BaseModel):
    key: str
    value: str

class SystemSettingOut(SystemSettingBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

class InvoiceConfig(BaseModel):
    prefix: str = "INV"
    start: int = 1
    current: int = 1
    format: str = "{prefix}-{number}"
    padding: int = 3

class FieldCoord(BaseModel):
    x: int
    y: int

class InvoiceTemplateConfig(BaseModel):
    template: Optional[str] = None  # base64 data URL of the image
    fields: dict = {}  # fieldId -> {x, y}
