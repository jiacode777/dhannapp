from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Enum, Table, CheckConstraint, Index
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from app.database.database import Base

class SampleStatus(enum.Enum):
    RECEIVED = "Received"
    TESTING = "Testing"
    REPORT_READY = "Report Ready"
    DELIVERED = "Delivered"

class InvoiceStatus(enum.Enum):
    UNPAID = "Unpaid"
    PARTIAL = "Partial"
    PAID = "Paid"

class AccountType(enum.Enum):
    ASSET = "asset"
    LIABILITY = "liability"
    INCOME = "income"
    EXPENSE = "expense"
    EQUITY = "equity"

class UserRole(enum.Enum):
    ADMIN = "admin"
    STAFF = "staff"

# --- AUTH SYSTEM ---
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.STAFF)
    created_at = Column(DateTime, default=datetime.utcnow)

# --- LEDGER SYSTEM (Tally-like) ---
class Account(Base):
    __tablename__ = "accounts"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    type = Column(Enum(AccountType), nullable=False)
    description = Column(String, nullable=True)
    
    debit_transactions = relationship("Transaction", foreign_keys="Transaction.debit_account_id", back_populates="debit_account")
    credit_transactions = relationship("Transaction", foreign_keys="Transaction.credit_account_id", back_populates="credit_account")

class Transaction(Base):
    __tablename__ = "transactions"
    id = Column(Integer, primary_key=True, index=True)
    date = Column(DateTime, default=datetime.utcnow)
    description = Column(String, nullable=True)
    amount = Column(Float, nullable=False)
    
    debit_account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    credit_account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    
    # Optional links to business objects
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=True)
    payment_id = Column(Integer, ForeignKey("payments.id"), nullable=True)

    debit_account = relationship("Account", foreign_keys=[debit_account_id], back_populates="debit_transactions")
    credit_account = relationship("Account", foreign_keys=[credit_account_id], back_populates="credit_transactions")

# --- BUSINESS LOGIC ---
sample_tests = Table(
    "sample_tests",
    Base.metadata,
    Column("id", Integer, primary_key=True),
    Column("sample_id", Integer, ForeignKey("samples.id")),
    Column("test_id", Integer, ForeignKey("tests.id")),
)

class Client(Base):
    __tablename__ = "clients"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    phone = Column(String, nullable=False)
    email = Column(String, nullable=True)
    company = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Link to their specific Ledger Account
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=True)
    
    samples = relationship("Sample", back_populates="client")
    invoices = relationship("Invoice", back_populates="client")
    payments = relationship("Payment", back_populates="client")

class Sample(Base):
    __tablename__ = "samples"
    id = Column(Integer, primary_key=True, index=True)
    sample_id = Column(String, unique=True, index=True, nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    sample_name = Column(String, nullable=False)
    status = Column(Enum(SampleStatus), default=SampleStatus.RECEIVED)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    client = relationship("Client", back_populates="samples")
    invoice = relationship("Invoice", back_populates="sample", uselist=False)
    tests = relationship("Test", secondary=sample_tests, back_populates="samples")

class Test(Base):
    __tablename__ = "tests"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    price = Column(Float, nullable=False)
    samples = relationship("Sample", secondary=sample_tests, back_populates="tests")

class Invoice(Base):
    __tablename__ = "invoices"
    id = Column(Integer, primary_key=True, index=True)
    invoice_id = Column(String, unique=True, index=True, nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    sample_id = Column(Integer, ForeignKey("samples.id"), unique=True, nullable=True)
    amount = Column(Float, nullable=False)
    status = Column(Enum(InvoiceStatus), default=InvoiceStatus.UNPAID)
    recipient_name = Column(String, nullable=True)
    recipient_phone = Column(String, nullable=True)
    recipient_address = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    client = relationship("Client", back_populates="invoices")
    sample = relationship("Sample", back_populates="invoice")
    transactions = relationship("Transaction", back_populates="invoice")

    __table_args__ = (
        CheckConstraint('amount > 0', name='check_invoice_amount_positive'),
    )

class Payment(Base):
    __tablename__ = "payments"
    id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(String, unique=True, index=True, nullable=False)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False)
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=True)
    amount = Column(Float, nullable=False)
    method = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    client = relationship("Client", back_populates="payments")
    transactions = relationship("Transaction", back_populates="payment")

    __table_args__ = (
        CheckConstraint('amount > 0', name='check_payment_amount_positive'),
    )

class SystemSetting(Base):
    __tablename__ = "system_settings"
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, unique=True, index=True, nullable=False)
    value = Column(String, nullable=False) # Store as JSON or string

# Add Transaction relationships to Invoice and Payment
Invoice.transactions = relationship("Transaction", backref="invoice", foreign_keys=[Transaction.invoice_id])
Payment.transactions = relationship("Transaction", backref="payment", foreign_keys=[Transaction.payment_id])
