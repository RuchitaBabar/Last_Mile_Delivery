import { useEffect, useState } from 'react';

// Interfaces
interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
}

interface Agent {
  id: string;
  userId: string;
  verificationStatus: string;
  availability: boolean;
  vehicleType: string;
  kycDocUrl: string;
  user: {
    name: string;
    email: string;
    phone: string;
  };
  currentZone?: {
    name: string;
  };
}

interface Zone {
  id: string;
  name: string;
  _count?: {
    areas: number;
  };
}

interface ZoneArea {
  pincode: string;
  zoneId: string;
  zone: {
    name: string;
  };
}

interface StatusHistoryItem {
  id: string;
  status: string;
  actor: string;
  actorRole: string;
  notes: string | null;
  timestamp: string;
}

interface Order {
  id: string;
  customerId: string;
  createdByUserId: string;
  pickupPincode: string;
  dropPincode: string;
  pickupZoneId: string;
  dropZoneId: string;
  length: number;
  breadth: number;
  height: number;
  actualWeight: number;
  volumetricWeight: number;
  billableWeight: number;
  orderType: 'B2B' | 'B2C';
  paymentType: 'PREPAID' | 'COD';
  charge: number;
  chargeIsEstimated: boolean;
  status: string;
  pendingAssignment: boolean;
  assignedAgentId: string | null;
  rescheduleCount: number;
  deliveryDate: string | null;
  createdAt: string;
  customer?: {
    name: string;
    email: string;
  };
  creator?: {
    name: string;
    role: string;
  };
  pickupZone?: { name: string };
  dropZone?: { name: string };
  assignedAgent?: {
    user: {
      name: string;
    };
  };
  statusHistory?: StatusHistoryItem[];
}

interface QuoteResponse {
  pickupZone: string;
  dropZone: string;
  zoneRelation: 'intra' | 'inter';
  volumetricWeight: number;
  billableWeight: number;
  rateApplied: number;
  codSurcharge: number;
  totalCharge: number;
}

interface AdminRequest {
  id: string;
  proposedEmail: string;
  proposedByAdminId: string;
  approvedByAdminId: string | null;
  status: string;
  createdAt: string;
  proposedByAdmin: {
    name: string;
    email: string;
  };
  approvedByAdmin?: {
    name: string;
    email: string;
  } | null;
}

type AuthMode = 'admin_login' | 'admin_signup' | 'customer_login' | 'customer_signup' | 'agent_login' | 'agent_signup';
type SelectedRole = 'customer' | 'agent' | 'admin' | null;
type AdminTabType = 'zones' | 'mappings' | 'rates' | 'create_order_admin' | 'all_orders' | 'agents' | 'admin_requests';
type CustomerTabType = 'create_order_cust' | 'my_orders';
type AgentTabType = 'my_deliveries';

function App() {
  // Authentication states
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [userId, setUserId] = useState<string | null>(localStorage.getItem('user_id'));
  const [userRole, setUserRole] = useState<string | null>(localStorage.getItem('user_role'));
  const [userEmail, setUserEmail] = useState<string | null>(localStorage.getItem('user_email'));
  const [userName, setUserName] = useState<string | null>(localStorage.getItem('user_name'));
  
  // Login/Signup forms
  const [authMode, setAuthMode] = useState<AuthMode>('customer_login');
  const [selectedRole, setSelectedRole] = useState<SelectedRole>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  
  // Agent onboarding extra fields
  const [vehicleType, setVehicleType] = useState('BIKE');
  const [kycDocUrl, setKycDocUrl] = useState('https://kyc.test.com/doc.pdf');

  // Agent Pending verification view states
  const [agentPendingVerification, setAgentPendingVerification] = useState(false);
  const [agentRejectionReason, setAgentRejectionReason] = useState<string | null>(null);

  // Admin Invite Signup token state
  const [adminInviteToken, setAdminInviteToken] = useState('');

  // Dashboard Tabs
  const [adminTab, setAdminTab] = useState<AdminTabType>('all_orders');
  const [customerTab, setCustomerTab] = useState<CustomerTabType>('my_orders');
  const [agentTab, setAgentTab] = useState<AgentTabType>('my_deliveries');

  // Selected Order for detail & timeline view in Agent Portal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Agent pickup weight verification form states
  const [showVerifyForm, setShowVerifyForm] = useState(false);
  const [verifyWeight, setVerifyWeight] = useState('');
  const [verifyLength, setVerifyLength] = useState('');
  const [verifyBreadth, setVerifyBreadth] = useState('');
  const [verifyHeight, setVerifyHeight] = useState('');

  // Customer reschedule date state mapping
  const [selectedRescheduleDateMap, setSelectedRescheduleDateMap] = useState<{ [orderId: string]: string }>({});

  // Flash alerts
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Entities loaded from backend
  const [zones, setZones] = useState<Zone[]>([]);
  const [mappings, setMappings] = useState<ZoneArea[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [approvedAgents, setApprovedAgents] = useState<Agent[]>([]);
  const [allAgents, setAllAgents] = useState<Agent[]>([]);
  const [adminRequests, setAdminRequests] = useState<AdminRequest[]>([]);

  // Manual override states
  const [selectedAgentMap, setSelectedAgentMap] = useState<{ [orderId: string]: string }>({});
  const [selectedOverrideStatusMap, setSelectedOverrideStatusMap] = useState<{ [orderId: string]: string }>({});

  // Admin filter states
  const [statusFilter, setStatusFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [agentFilter, setAgentFilter] = useState('');

  // CRUD Form fields
  const [newZoneName, setNewZoneName] = useState('');
  const [newPincode, setNewPincode] = useState('');
  const [newMappingZoneId, setNewMappingZoneId] = useState('');
  const [proposedAdminEmail, setProposedAdminEmail] = useState('');
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);

  // Rate card inputs
  const [b2bIntra, setB2bIntra] = useState('50');
  const [b2bInter, setB2bInter] = useState('100');
  const [b2bCod, setB2bCod] = useState('15');
  const [b2cIntra, setB2cIntra] = useState('40');
  const [b2cInter, setB2cInter] = useState('80');
  const [b2cCod, setB2cCod] = useState('10');

  // Order creation form fields (shared layout)
  const [orderCustomerId, setOrderCustomerId] = useState(''); 
  const [pickupPincode, setPickupPincode] = useState('110001');
  const [dropPincode, setDropPincode] = useState('110002');
  const [length, setLength] = useState('10');
  const [breadth, setBreadth] = useState('10');
  const [height, setHeight] = useState('10');
  const [actualWeight, setActualWeight] = useState('1');
  const [orderType, setOrderType] = useState<'B2B' | 'B2C'>('B2C');
  const [paymentType, setPaymentType] = useState<'PREPAID' | 'COD'>('PREPAID');

  // Live pricing quote results
  const [liveQuote, setLiveQuote] = useState<QuoteResponse | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // Base URL config
  const apiUrl = (import.meta as any).env.VITE_API_URL || 'http://localhost:5000';
  const cleanUrl = apiUrl.endsWith('/') ? apiUrl.slice(0, -1) : apiUrl;

  const flashError = (msg: string) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(null), 5000);
  };

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Check URL query parameters for Admin Invite Token
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteToken = params.get('token');
    if (inviteToken) {
      setAdminInviteToken(inviteToken);
      setAuthMode('admin_signup');
    }
  }, []);

  // Sync state on load
  useEffect(() => {
    if (token) {
      void loadData();
    }
  }, [token, adminTab, customerTab, agentTab]);

  // Live quoting engine listener
  useEffect(() => {
    if (token) {
      const delayDebounce = setTimeout(() => {
        void fetchLiveQuote();
      }, 400);
      return () => clearTimeout(delayDebounce);
    }
  }, [pickupPincode, dropPincode, length, breadth, height, actualWeight, orderType, paymentType, token]);

  // Pre-populate verification form values when order selection changes
  useEffect(() => {
    if (selectedOrder) {
      setVerifyWeight(selectedOrder.actualWeight.toString());
      setVerifyLength(selectedOrder.length.toString());
      setVerifyBreadth(selectedOrder.breadth.toString());
      setVerifyHeight(selectedOrder.height.toString());
      setShowVerifyForm(false);
    }
  }, [selectedOrder?.id]);

  const loadData = async () => {
    try {
      if (userRole === 'ADMIN') {
        if (adminTab === 'zones') await fetchZones();
        else if (adminTab === 'mappings') {
          await fetchZones();
          await fetchMappings();
        } else if (adminTab === 'rates') {
          await fetchRateCards();
        } else if (adminTab === 'create_order_admin') {
          await fetchCustomers();
        } else if (adminTab === 'all_orders') {
          await fetchOrders();
          await fetchApprovedAgents();
          await fetchZones();
        } else if (adminTab === 'agents') {
          await fetchAllAgents();
        } else if (adminTab === 'admin_requests') {
          await fetchAdminRequests();
        }
      } else if (userRole === 'AGENT') {
        if (agentTab === 'my_deliveries') {
          await fetchOrders();
        }
      } else {
        if (customerTab === 'my_orders') {
          await fetchOrders();
        }
      }
    } catch (err: any) {
      flashError(err.message || 'Sync error');
    }
  };

  // Authentication Actions
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    let url = `${cleanUrl}/api/auth/login`;
    let body: any = { email, password };

    if (authMode === 'customer_signup') {
      url = `${cleanUrl}/api/auth/signup/customer`;
      body = { email, password, name, phone };
    } else if (authMode === 'agent_signup') {
      url = `${cleanUrl}/api/auth/signup/agent`;
      body = { email, password, name, phone, vehicleType, kycDocUrl };
    } else if (authMode === 'admin_signup') {
      url = `${cleanUrl}/api/auth/signup/admin`;
      body = { token: adminInviteToken, name, phone, password };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      
      // Handle Agent Verification Status errors (Mission 11)
      if (!res.ok) {
        if (res.status === 403 && data.error) {
          if (data.error.includes('pending verification') || data.status === 'PENDING') {
            setAgentPendingVerification(true);
            setAgentRejectionReason(null);
            setLoading(false);
            return;
          } else if (data.error.includes('rejected') || data.status === 'REJECTED') {
            setAgentPendingVerification(false);
            setAgentRejectionReason(data.error);
            setLoading(false);
            return;
          }
        }
        throw new Error(data.error || 'Authentication action failed');
      }

      if (authMode === 'agent_signup') {
        setAgentPendingVerification(true);
        setAgentRejectionReason(null);
        setLoading(false);
        return;
      }

      if (authMode === 'admin_signup') {
        flashSuccess('Admin registration completed successfully! Please sign in.');
        setAuthMode('admin_login');
        setAdminInviteToken('');
        setName('');
        setPhone('');
        setPassword('');
        setLoading(false);
        return;
      }

      if (authMode === 'admin_login' && data.user.role !== 'ADMIN') {
        throw new Error('Forbidden: Account lacks administrative credentials');
      }

      setToken(data.token);
      setUserId(data.user.id);
      setUserRole(data.user.role);
      setUserEmail(data.user.email);
      setUserName(data.user.name);

      localStorage.setItem('token', data.token);
      localStorage.setItem('user_id', data.user.id);
      localStorage.setItem('user_role', data.user.role);
      localStorage.setItem('user_email', data.user.email);
      localStorage.setItem('user_name', data.user.name);

      flashSuccess(`Authenticated as ${data.user.name}`);
      setEmail('');
      setPassword('');
      setName('');
      setPhone('');
      
      if (data.user.role === 'ADMIN') {
        setAdminTab('all_orders');
      } else if (data.user.role === 'AGENT') {
        setAgentTab('my_deliveries');
      } else {
        setCustomerTab('my_orders');
      }
    } catch (err: any) {
      flashError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUserId(null);
    setUserRole(null);
    setUserEmail(null);
    setUserName(null);
    localStorage.clear();
    setLiveQuote(null);
    setQuoteError(null);
    setSelectedOrder(null);
    setAgentPendingVerification(false);
    setAgentRejectionReason(null);
    setGeneratedInviteLink(null);
    setSelectedRole(null);
    flashSuccess('Logged out.');
  };

  // Fetch functions
  const fetchZones = async () => {
    const res = await fetch(`${cleanUrl}/api/admin/zones`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) setZones(data);
  };

  const fetchMappings = async () => {
    const res = await fetch(`${cleanUrl}/api/admin/zones/areas`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) setMappings(data);
  };

  const fetchOrders = async () => {
    const res = await fetch(`${cleanUrl}/api/orders`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) {
      setOrders(data);
      // Update selectedOrder details live if active
      if (selectedOrder) {
        const freshSelected = data.find((o: Order) => o.id === selectedOrder.id);
        if (freshSelected) setSelectedOrder(freshSelected);
      }
    }
  };

  const fetchCustomers = async () => {
    const res = await fetch(`${cleanUrl}/api/orders/customers`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) setCustomers(data);
  };

  const fetchApprovedAgents = async () => {
    const res = await fetch(`${cleanUrl}/api/orders/agents`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) setApprovedAgents(data);
  };

  const fetchAllAgents = async () => {
    const res = await fetch(`${cleanUrl}/api/admin/agents`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) setAllAgents(data);
  };

  const fetchAdminRequests = async () => {
    const res = await fetch(`${cleanUrl}/api/auth/admin/requests`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) setAdminRequests(data);
  };

  const fetchRateCards = async () => {
    const res = await fetch(`${cleanUrl}/api/admin/rate-cards`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) {
      const b2b = data.find((r: any) => r.orderType === 'B2B');
      if (b2b) {
        setB2bIntra(b2b.intraZoneRate.toString());
        setB2bInter(b2b.interZoneRate.toString());
        setB2bCod(b2b.codSurcharge.toString());
      }
      const b2c = data.find((r: any) => r.orderType === 'B2C');
      if (b2c) {
        setB2cIntra(b2c.intraZoneRate.toString());
        setB2cInter(b2c.interZoneRate.toString());
        setB2cCod(b2c.codSurcharge.toString());
      }
    }
  };

  // Live pricing quote engine query
  const fetchLiveQuote = async () => {
    if (!pickupPincode || !dropPincode || !length || !breadth || !height || !actualWeight) return;

    setQuoteError(null);
    try {
      const res = await fetch(`${cleanUrl}/api/orders/quote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pickupPincode,
          dropPincode,
          length: parseFloat(length),
          breadth: parseFloat(breadth),
          height: parseFloat(height),
          actualWeight: parseFloat(actualWeight),
          orderType,
          paymentType,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pricing error');
      setLiveQuote(data);
    } catch (err: any) {
      setLiveQuote(null);
      setQuoteError(err.message);
    }
  };

  // Confirm Order Actions
  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quoteError || !liveQuote) {
      flashError('Cannot confirm: pricing estimate contains errors.');
      return;
    }

    setLoading(true);
    const isAdminMode = userRole === 'ADMIN';
    const endpoint = isAdminMode ? `${cleanUrl}/api/orders/admin/confirm` : `${cleanUrl}/api/orders/confirm`;
    
    const body: any = {
      pickupPincode,
      dropPincode,
      length: parseFloat(length),
      breadth: parseFloat(breadth),
      height: parseFloat(height),
      actualWeight: parseFloat(actualWeight),
      orderType,
      paymentType,
    };

    if (isAdminMode) {
      if (!orderCustomerId) {
        flashError('Please select a target customer.');
        setLoading(false);
        return;
      }
      body.customerId = orderCustomerId;
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to place order');

      flashSuccess(`Order successfully submitted (ID: ${data.order.id.substring(0,8)}...)`);
      setOrderCustomerId('');
      
      if (isAdminMode) {
        setAdminTab('all_orders');
      } else {
        setCustomerTab('my_orders');
      }
    } catch (err: any) {
      flashError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Status Lifecycle Progression (valid transition checks executed backend-side)
  const handleStatusUpdate = async (orderId: string, newStatus: string) => {
    try {
      const res = await fetch(`${cleanUrl}/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus, notes: `Lifecycle progression to ${newStatus}` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed');
      flashSuccess(`Status successfully progressed to "${newStatus}"`);
      void fetchOrders();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // Agent Pickup verified dimensions submit action
  const handleVerifyAndPickup = async (orderId: string) => {
    const actWt = parseFloat(verifyWeight);
    const len = parseFloat(verifyLength);
    const brd = parseFloat(verifyBreadth);
    const hgt = parseFloat(verifyHeight);

    if (isNaN(actWt) || isNaN(len) || isNaN(brd) || isNaN(hgt) || actWt <= 0 || len <= 0 || brd <= 0 || hgt <= 0) {
      flashError('All dimensions and weight values must be positive numbers.');
      return;
    }

    try {
      const res = await fetch(`${cleanUrl}/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: 'PICKED_UP',
          actualWeight: actWt,
          length: len,
          breadth: brd,
          height: hgt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification & Pickup failed');
      flashSuccess('Order weight and dimensions verified. Package picked up successfully.');
      setShowVerifyForm(false);
      void fetchOrders();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // Customer reschedule action (Mission 9)
  const handleReschedule = async (orderId: string, deliveryDate: string) => {
    if (!deliveryDate) {
      flashError('Please select a valid future delivery date.');
      return;
    }

    try {
      const res = await fetch(`${cleanUrl}/api/orders/${orderId}/reschedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ deliveryDate }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reschedule');

      flashSuccess(`Delivery rescheduled successfully! Attempt #${data.order.rescheduleCount}`);
      setSelectedRescheduleDateMap({
        ...selectedRescheduleDateMap,
        [orderId]: '',
      });
      void fetchOrders();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // Propose Admin email proposal (Mission 11)
  const handleProposeAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposedAdminEmail) return;
    try {
      const res = await fetch(`${cleanUrl}/api/auth/admin/propose`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ proposedEmail: proposedAdminEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin proposal failed');

      flashSuccess(`Proposed admin registration invite for "${proposedAdminEmail}".`);
      setProposedAdminEmail('');
      void fetchAdminRequests();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // Approve Admin proposal (Mission 11 - Maker-Checker)
  const handleApproveAdmin = async (requestId: string) => {
    try {
      const res = await fetch(`${cleanUrl}/api/auth/admin/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ requestId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin approval failed');

      flashSuccess('Admin proposal approved successfully.');
      if (data.inviteToken) {
        const fullLink = `${window.location.origin}/?token=${data.inviteToken}`;
        setGeneratedInviteLink(fullLink);
      }
      void fetchAdminRequests();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // Admin Manual override route (bypasses transition checks)
  const handleAdminOverrideStatus = async (orderId: string) => {
    const status = selectedOverrideStatusMap[orderId];
    if (!status) {
      flashError('Please select an override status target.');
      return;
    }

    try {
      const res = await fetch(`${cleanUrl}/api/orders/${orderId}/status/override`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status, notes: 'Administrator override forced transition' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Override failed');
      flashSuccess(`Admin override: forced status to "${status}"`);
      // Reset override selector state
      setSelectedOverrideStatusMap({
        ...selectedOverrideStatusMap,
        [orderId]: '',
      });
      void fetchOrders();
      void fetchApprovedAgents();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // Admin verify/approve/reject agent profile
  const handleVerifyAgent = async (profileId: string, action: 'APPROVED' | 'REJECTED') => {
    try {
      const res = await fetch(`${cleanUrl}/api/admin/agents/${profileId}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, notes: `Verified status as ${action} via dashboard.` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      flashSuccess(`Agent status successfully set to ${action}.`);
      void fetchAllAgents();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // Manual Agent Assignment Override
  const handleManualAssignment = async (orderId: string) => {
    const agentId = selectedAgentMap[orderId];
    if (!agentId) {
      flashError('Please select an agent from the dropdown.');
      return;
    }

    try {
      const res = await fetch(`${cleanUrl}/api/orders/${orderId}/assign-agent`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ agentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Manual override failed');
      flashSuccess('Agent manually assigned successfully.');
      void fetchOrders();
      void fetchApprovedAgents();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // CRUD Form Handlers
  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName) return;
    try {
      const res = await fetch(`${cleanUrl}/api/admin/zones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: newZoneName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flashSuccess(`Zone "${newZoneName}" created.`);
      setNewZoneName('');
      void fetchZones();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  const handleDeleteZone = async (id: string) => {
    if (!confirm('Delete this zone? Pincode links will cascade delete.')) return;
    try {
      const res = await fetch(`${cleanUrl}/api/admin/zones/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Delete failed');
      flashSuccess('Zone deleted.');
      void fetchZones();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  const handleCreateMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPincode || !newMappingZoneId) return;
    try {
      const res = await fetch(`${cleanUrl}/api/admin/zones/areas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pincode: newPincode, zoneId: newMappingZoneId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flashSuccess(`Pincode ${newPincode} mapped.`);
      setNewPincode('');
      void fetchMappings();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  const handleDeleteMapping = async (pincode: string) => {
    try {
      const res = await fetch(`${cleanUrl}/api/admin/zones/areas/${pincode}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Unlink failed');
      flashSuccess(`Pincode ${pincode} unlinked.`);
      void fetchMappings();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  const handleUpdateRateCard = async (type: 'B2B' | 'B2C') => {
    const isB2b = type === 'B2B';
    const body = {
      orderType: type,
      intraZoneRate: parseFloat(isB2b ? b2bIntra : b2cIntra),
      interZoneRate: parseFloat(isB2b ? b2bInter : b2cInter),
      codSurcharge: parseFloat(isB2b ? b2bCod : b2cCod),
    };
    try {
      const res = await fetch(`${cleanUrl}/api/admin/rate-cards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Update failed');
      flashSuccess(`${type} Rate card updated.`);
      void fetchRateCards();
    } catch (err: any) {
      flashError(err.message);
    }
  };

  // Render Pending/Rejected Agent Status Screen (Mission 11)
  if (agentPendingVerification || agentRejectionReason) {
    return (
      <div className="auth-container">
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          <div style={{ fontSize: '3rem', marginBottom: '20px' }}>
            {agentRejectionReason ? '❌' : '⏳'}
          </div>
          {agentRejectionReason ? (
            <>
              <h1>Verification Rejected</h1>
              <p style={{ color: '#ef4444', fontWeight: 600, margin: '15px 0' }}>
                {agentRejectionReason}
              </p>
              <p className="subtitle" style={{ fontSize: '0.85rem' }}>
                Your delivery agent onboarding request has been reviewed and rejected. Please contact support for clarifications.
              </p>
            </>
          ) : (
            <>
              <h1>Verification Pending</h1>
              <p className="subtitle" style={{ margin: '15px 0', fontSize: '0.95rem' }}>
                Your registered delivery agent account is currently pending verification approval by a system administrator.
              </p>
              <p className="subtitle" style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Please contact logistics administration if you believe this is in error.
              </p>
            </>
          )}
          <button className="btn btn-secondary" style={{ marginTop: '24px' }} onClick={handleLogout}>
            Back to Login / Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Render Login Panel
  if (!token) {
    // Step 1: Role Picker
    if (!selectedRole) {
      return (
        <div className="auth-container" style={{ maxWidth: '600px' }}>
          <div className="card" style={{ padding: '48px 40px' }}>
            <h1>Logistics Hub</h1>
            <p className="subtitle">Last-mile Delivery Management & Calculation Portal</p>
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '28px' }}>Select your role to continue</p>

            {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}
            {successMsg && <div className="alert alert-success">{successMsg}</div>}

            <div className="role-picker-grid">
              {/* Customer Card */}
              <button className="role-card role-card--customer" onClick={() => { setSelectedRole('customer'); setAuthMode('customer_login'); setErrorMsg(null); setSuccessMsg(null); }}>
                <div className="role-card__icon">👤</div>
                <div className="role-card__title">Customer</div>
                <div className="role-card__desc">Place & track your deliveries</div>
              </button>

              {/* Agent Card */}
              <button className="role-card role-card--agent" onClick={() => { setSelectedRole('agent'); setAuthMode('agent_login'); setErrorMsg(null); setSuccessMsg(null); }}>
                <div className="role-card__icon">🚚</div>
                <div className="role-card__title">Delivery Agent</div>
                <div className="role-card__desc">Manage your assigned deliveries</div>
              </button>

              {/* Admin Card */}
              <button className="role-card role-card--admin" onClick={() => { setSelectedRole('admin'); setAuthMode('admin_login'); setErrorMsg(null); setSuccessMsg(null); }}>
                <div className="role-card__icon">🛡️</div>
                <div className="role-card__title">Admin</div>
                <div className="role-card__desc">System management & oversight</div>
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Step 2: Role-specific Login/Signup Form
    const roleLabel = selectedRole === 'customer' ? 'Customer' : selectedRole === 'agent' ? 'Delivery Agent' : 'Admin';
    const loginMode: AuthMode = `${selectedRole}_login` as AuthMode;
    const signupMode: AuthMode = `${selectedRole}_signup` as AuthMode;
    const isLogin = authMode === loginMode;

    return (
      <div className="auth-container">
        <div className="card">
          {/* Back button */}
          <button
            className="back-btn"
            onClick={() => { setSelectedRole(null); setErrorMsg(null); setSuccessMsg(null); }}
          >
            ← Back to Role Selection
          </button>

          <h1 style={{ marginTop: '12px' }}>{roleLabel} Portal</h1>
          <p className="subtitle">
            {isLogin ? `Sign in to your ${roleLabel.toLowerCase()} account` : `Create a new ${roleLabel.toLowerCase()} account`}
          </p>

          {/* Toggle: Sign In / Create Account */}
          <div className="tab-container" style={{ marginBottom: '24px' }}>
            <button
              className={`tab-btn ${isLogin ? 'active' : ''}`}
              onClick={() => { setAuthMode(loginMode); setErrorMsg(null); }}
            >
              Sign In
            </button>
            <button
              className={`tab-btn ${!isLogin ? 'active' : ''}`}
              onClick={() => { setAuthMode(signupMode); setErrorMsg(null); }}
            >
              {selectedRole === 'agent' ? 'Register as Agent' : selectedRole === 'admin' ? 'Redeem Invite' : 'Create Account'}
            </button>
          </div>

          {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}
          {successMsg && <div className="alert alert-success">{successMsg}</div>}

          <form onSubmit={handleAuthSubmit}>
            {authMode === 'admin_signup' && (
              <div className="form-group">
                <label>Admin Invite Token</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Paste JWT invite token here..."
                  value={adminInviteToken}
                  onChange={(e) => setAdminInviteToken(e.target.value)}
                  required
                />
              </div>
            )}

            {(authMode === 'customer_signup' || authMode === 'agent_signup' || authMode === 'admin_signup') && (
              <>
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Contact Phone</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="9998887777"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            {authMode === 'agent_signup' && (
              <>
                <div className="form-group">
                  <label>Vehicle Type</label>
                  <select
                    className="form-control"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                  >
                    <option value="BIKE">Two Wheeler (Bike)</option>
                    <option value="VAN">Four Wheeler (Van)</option>
                    <option value="TRUCK">Heavy Vehicle (Truck)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>KYC Document Verification URL</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="https://kyc.test.com/doc.pdf"
                    value={kycDocUrl}
                    onChange={(e) => setKycDocUrl(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            {authMode !== 'admin_signup' && (
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  className="form-control"
                  placeholder={selectedRole === 'admin' ? 'admin@test.com' : 'you@example.com'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            )}
            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                className="form-control"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn" disabled={loading}>
              {loading
                ? 'Processing...'
                : authMode === 'customer_signup'
                ? 'Register Customer'
                : authMode === 'agent_signup'
                ? 'Submit Agent Registration'
                : authMode === 'admin_signup'
                ? 'Redeem Invite & Signup Admin'
                : authMode === 'admin_login'
                ? 'Login as Admin'
                : authMode === 'agent_login'
                ? 'Sign In as Agent'
                : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Render Portals based on Role
  const isAdmin = userRole === 'ADMIN';
  const isAgent = userRole === 'AGENT';

  // Shared Order Placement Form Component Layout
  const renderOrderForm = () => (
    <div className="admin-grid">
      <div className="card">
        <h2 className="panel-title">Calculate & Confirm</h2>
        <form onSubmit={handleConfirmOrder}>
          {isAdmin && (
            <div className="form-group">
              <label>Select Customer</label>
              <select
                className="form-control"
                value={orderCustomerId}
                onChange={(e) => setOrderCustomerId(e.target.value)}
                required
              >
                <option value="">-- Choose Customer --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="form-group">
              <label>Pickup Pincode</label>
              <input
                type="text"
                className="form-control"
                value={pickupPincode}
                onChange={(e) => setPickupPincode(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Drop Pincode</label>
              <input
                type="text"
                className="form-control"
                value={dropPincode}
                onChange={(e) => setDropPincode(e.target.value)}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            <div className="form-group">
              <label>Length (cm)</label>
              <input
                type="number"
                className="form-control"
                value={length}
                onChange={(e) => setLength(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Breadth (cm)</label>
              <input
                type="number"
                className="form-control"
                value={breadth}
                onChange={(e) => setBreadth(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Height (cm)</label>
              <input
                type="number"
                className="form-control"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Actual Weight (Kg)</label>
            <input
              type="number"
              step="0.1"
              className="form-control"
              value={actualWeight}
              onChange={(e) => setActualWeight(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="form-group">
              <label>Order Type</label>
              <select
                className="form-control"
                value={orderType}
                onChange={(e) => setOrderType(e.target.value as any)}
              >
                <option value="B2C">B2C (Retail)</option>
                <option value="B2B">B2B (Enterprise)</option>
              </select>
            </div>
            <div className="form-group">
              <label>Payment Method</label>
              <select
                className="form-control"
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value as any)}
              >
                <option value="PREPAID">Prepaid</option>
                <option value="COD">COD</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn" disabled={loading || !!quoteError || !liveQuote}>
            {loading ? 'Submitting...' : isAdmin ? 'Confirm Order (Estimated)' : 'Confirm Order'}
          </button>
        </form>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
        <h2 className="panel-title">Pricing Breakdown</h2>

        {quoteError && (
          <div className="status-panel error" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div className="status-indicator">
              <span className="pulse-dot"></span>
              <span className="status-label">Calculation Blocked</span>
            </div>
            <div className="status-content" style={{ fontSize: '0.95rem' }}>{quoteError}</div>
          </div>
        )}

        {!quoteError && liveQuote && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div className="status-panel success">
              <div className="status-indicator">
                <span className="pulse-dot"></span>
                <span className="status-label" style={{ color: '#10b981' }}>Quote Active</span>
              </div>
              <div style={{ fontSize: '2.5rem', fontWeight: 700, fontFamily: 'Space Grotesk', margin: '15px 0' }}>
                ₹{liveQuote.totalCharge.toFixed(2)}
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                {isAdmin ? '🔴 Admin estimation: this quote is reviewable' : '🟢 Fixed quote: rate is guaranteed'}
              </p>
            </div>

            <div className="meta-info" style={{ borderTop: 'none', paddingTop: 0 }}>
              <div className="meta-row">
                <span className="meta-label">Routing Relation:</span>
                <span className="meta-value" style={{ textTransform: 'uppercase' }}>
                  {liveQuote.pickupZone} ➜ {liveQuote.dropZone} ({liveQuote.zoneRelation})
                </span>
              </div>
              <div className="meta-row">
                <span className="meta-label">Volumetric Weight:</span>
                <span className="meta-value">{liveQuote.volumetricWeight.toFixed(2)} Kg</span>
              </div>
              <div className="meta-row">
                <span className="meta-label">Billable Weight:</span>
                <span className="meta-value" style={{ color: '#3b82f6', fontWeight: 600 }}>
                  {liveQuote.billableWeight.toFixed(2)} Kg
                </span>
              </div>
              <div className="meta-row">
                <span className="meta-label">Base Zone Rate:</span>
                <span className="meta-value">₹{liveQuote.rateApplied.toFixed(2)} / Kg</span>
              </div>
              <div className="meta-row">
                <span className="meta-label">COD Surcharge:</span>
                <span className="meta-value">₹{liveQuote.codSurcharge.toFixed(2)}</span>
              </div>
            </div>
          </div>
        )}

        {!quoteError && !liveQuote && (
          <div className="status-panel loading" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div className="status-indicator">
              <span className="pulse-dot"></span>
              <span className="status-label">Awaiting Inputs</span>
            </div>
            <div className="status-content" style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Fill in dimensions and pincodes to calculate price...
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // Render Admin View
  if (isAdmin) {
    // Client-side filtering logic for orders (Mission 11)
    const filteredOrders = orders.filter((o) => {
      const matchesStatus = !statusFilter || o.status === statusFilter;
      const matchesZone = !zoneFilter || o.pickupZoneId === zoneFilter || o.dropZoneId === zoneFilter;
      const matchesAgent = !agentFilter || o.assignedAgentId === agentFilter;
      return matchesStatus && matchesZone && matchesAgent;
    });

    return (
      <div className="container" style={{ maxWidth: '1280px' }}>
        {/* Header */}
        <div className="dashboard-header">
          <div className="user-profile">
            <div className="avatar">A</div>
            <div className="user-details">
              <div className="user-name">{userName} ({userEmail})</div>
              <div className="user-role">Administrator Portal</div>
            </div>
          </div>
          <button className="btn btn-secondary btn-logout" onClick={handleLogout}>
            Sign Out
          </button>
        </div>

        {/* Alerts */}
        {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}
        {successMsg && <div className="alert alert-success">{successMsg}</div>}

        {/* Tab Selection */}
        <div className="tab-container" style={{ overflowX: 'auto', whiteSpace: 'nowrap' }}>
          <button
            className={`tab-btn ${adminTab === 'all_orders' ? 'active' : ''}`}
            onClick={() => setAdminTab('all_orders')}
          >
            All Orders
          </button>
          <button
            className={`tab-btn ${adminTab === 'create_order_admin' ? 'active' : ''}`}
            onClick={() => setAdminTab('create_order_admin')}
          >
            Assisted Booking
          </button>
          <button
            className={`tab-btn ${adminTab === 'agents' ? 'active' : ''}`}
            onClick={() => setAdminTab('agents')}
          >
            Agents Directory
          </button>
          <button
            className={`tab-btn ${adminTab === 'admin_requests' ? 'active' : ''}`}
            onClick={() => setAdminTab('admin_requests')}
          >
            Admin Proposals
          </button>
          <button
            className={`tab-btn ${adminTab === 'zones' ? 'active' : ''}`}
            onClick={() => setAdminTab('zones')}
          >
            Zones
          </button>
          <button
            className={`tab-btn ${adminTab === 'mappings' ? 'active' : ''}`}
            onClick={() => setAdminTab('mappings')}
          >
            Pincodes
          </button>
          <button
            className={`tab-btn ${adminTab === 'rates' ? 'active' : ''}`}
            onClick={() => setAdminTab('rates')}
          >
            Pricing
          </button>
        </div>

        {/* All Orders view */}
        {adminTab === 'all_orders' && (
          <div className="card">
            <h2 className="panel-title">Track active shipments</h2>

            {/* Filter selectors bar (Mission 11) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '20px', padding: '16px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ fontSize: '0.75rem', marginBottom: '4px' }}>Filter Status</label>
                <select className="form-control" style={{ fontSize: '0.8rem', padding: '6px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">All Statuses</option>
                  <option value="PLACED">Placed (Created)</option>
                  <option value="ASSIGNED">Assigned</option>
                  <option value="PICKED_UP">Picked Up</option>
                  <option value="IN_TRANSIT">In Transit</option>
                  <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="FAILED">Failed</option>
                </select>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ fontSize: '0.75rem', marginBottom: '4px' }}>Filter Zone</label>
                <select className="form-control" style={{ fontSize: '0.8rem', padding: '6px' }} value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)}>
                  <option value="">All Zones</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>{z.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ fontSize: '0.75rem', marginBottom: '4px' }}>Filter Agent</label>
                <select className="form-control" style={{ fontSize: '0.8rem', padding: '6px' }} value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)}>
                  <option value="">All Agents</option>
                  {approvedAgents.map((a) => (
                    <option key={a.id} value={a.id}>{a.user?.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.8rem', padding: '8px', height: '36px', width: '100%', margin: 0 }}
                  onClick={() => {
                    setStatusFilter('');
                    setZoneFilter('');
                    setAgentFilter('');
                  }}
                >
                  Clear Filters
                </button>
              </div>
            </div>

            <div className="table-container">
              {filteredOrders.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }}>No orders match the selected filters.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Route</th>
                      <th>Charge</th>
                      <th>Current Agent</th>
                      <th>Auto/Manual Assignment</th>
                      <th>Status & Force Override</th>
                      <th>Created By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => {
                      const isPending = o.pendingAssignment;
                      return (
                        <tr key={o.id}>
                          <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                            {o.id.substring(0, 8)}...
                          </td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{o.customer?.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {o.customer?.email}
                            </div>
                          </td>
                          <td>
                            <span style={{ fontWeight: 600 }}>{o.pickupPincode}</span> ➜{' '}
                            <span style={{ fontWeight: 600 }}>{o.dropPincode}</span>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Wt: {o.billableWeight.toFixed(1)} Kg
                            </div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>₹{o.charge.toFixed(2)}</div>
                            <span
                              className="badge"
                              style={{
                                fontSize: '0.65rem',
                                padding: '2px 6px',
                                background: o.chargeIsEstimated
                                  ? 'linear-gradient(135deg, #f59e0b, #d97706)'
                                  : 'linear-gradient(135deg, #10b981, #059669)',
                                boxShadow: 'none',
                              }}
                            >
                              {o.chargeIsEstimated ? 'Estimated' : 'Confirmed'}
                            </span>
                          </td>
                          <td>
                            {o.assignedAgent?.user.name || (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>None</span>
                            )}
                          </td>
                          <td>
                            {isPending ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <span
                                  className="badge animate-pulse"
                                  style={{
                                    fontSize: '0.7rem',
                                    background: 'linear-gradient(135deg, #f59e0b, #b45309)',
                                    color: '#fff',
                                    boxShadow: 'none',
                                    border: 'none'
                                  }}
                                >
                                  Awaiting assignment
                                </span>
                                <div style={{ display: 'flex', gap: '4px' }}>
                                  <select
                                    className="form-control"
                                    style={{ fontSize: '0.75rem', padding: '2px 4px', height: 'auto', width: '120px' }}
                                    value={selectedAgentMap[o.id] || ''}
                                    onChange={(e) =>
                                      setSelectedAgentMap({
                                        ...selectedAgentMap,
                                        [o.id]: e.target.value,
                                      })
                                    }
                                  >
                                    <option value="">-- Choose Agent --</option>
                                    {approvedAgents.map((a) => (
                                      <option key={a.userId} value={a.userId}>
                                        {a.user.name} ({a.availability ? 'Free' : 'Busy'})
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    className="btn btn-secondary"
                                    style={{ fontSize: '0.7rem', padding: '2px 6px', height: 'auto' }}
                                    onClick={() => handleManualAssignment(o.id)}
                                  >
                                    Assign
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Auto-assigned</span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span style={{ color: '#3b82f6', fontWeight: 600, fontSize: '0.85rem' }}>
                                {o.status}
                              </span>
                              {/* Admin Force Override Status UI */}
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <select
                                  className="form-control"
                                  style={{ fontSize: '0.75rem', padding: '2px 4px', height: 'auto', width: '120px' }}
                                  value={selectedOverrideStatusMap[o.id] || ''}
                                  onChange={(e) =>
                                    setSelectedOverrideStatusMap({
                                      ...selectedOverrideStatusMap,
                                      [o.id]: e.target.value,
                                    })
                                  }
                                >
                                  <option value="">-- Force Status --</option>
                                  <option value="PLACED">Created (Placed)</option>
                                  <option value="ASSIGNED">Assigned</option>
                                  <option value="PICKED_UP">Picked Up</option>
                                  <option value="IN_TRANSIT">In Transit</option>
                                  <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                                  <option value="DELIVERED">Delivered</option>
                                  <option value="FAILED">Failed</option>
                                </select>
                                <button
                                  className="btn btn-secondary"
                                  style={{ fontSize: '0.7rem', padding: '2px 6px', height: 'auto', background: '#ef4444' }}
                                  onClick={() => handleAdminOverrideStatus(o.id)}
                                >
                                  Override
                                </button>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.85rem' }}>{o.creator?.name}</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              ({o.creator?.role})
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Admin Assisted Order Placement tab */}
        {adminTab === 'create_order_admin' && renderOrderForm()}

        {/* Admin Agent verifications and approval directory */}
        {adminTab === 'agents' && (
          <div className="card">
            <h2 className="panel-title">Agents Verification Dashboard</h2>
            <div className="table-container">
              {allAgents.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }}>No registered agents found.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Agent ID</th>
                      <th>Name</th>
                      <th>Email & Phone</th>
                      <th>Vehicle</th>
                      <th>KYC Link</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allAgents.map((a) => (
                      <tr key={a.id}>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{a.id.substring(0, 8)}...</td>
                        <td style={{ fontWeight: 600 }}>{a.user?.name}</td>
                        <td>
                          <div>{a.user?.email}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{a.user?.phone}</div>
                        </td>
                        <td>{a.vehicleType}</td>
                        <td>
                          <a href={a.kycDocUrl} target="_blank" rel="noreferrer" style={{ color: '#3b82f6', textDecoration: 'underline', fontSize: '0.85rem' }}>
                            View KYC
                          </a>
                        </td>
                        <td>
                          <span
                            className="badge"
                            style={{
                              fontSize: '0.7rem',
                              background:
                                a.verificationStatus === 'APPROVED'
                                  ? 'rgba(16, 185, 129, 0.15)'
                                  : a.verificationStatus === 'REJECTED'
                                  ? 'rgba(239, 68, 68, 0.15)'
                                  : 'rgba(245, 158, 11, 0.15)',
                              color:
                                a.verificationStatus === 'APPROVED'
                                  ? '#10b981'
                                  : a.verificationStatus === 'REJECTED'
                                  ? '#ef4444'
                                  : '#f59e0b',
                              border: 'none',
                              boxShadow: 'none',
                            }}
                          >
                            {a.verificationStatus}
                          </span>
                        </td>
                        <td>
                          {a.verificationStatus === 'PENDING' && (
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                className="btn"
                                style={{ fontSize: '0.75rem', padding: '4px 8px', background: '#10b981', width: 'auto' }}
                                onClick={() => handleVerifyAgent(a.id, 'APPROVED')}
                              >
                                Approve
                              </button>
                              <button
                                className="btn"
                                style={{ fontSize: '0.75rem', padding: '4px 8px', background: '#ef4444', width: 'auto' }}
                                onClick={() => handleVerifyAgent(a.id, 'REJECTED')}
                              >
                                Reject
                              </button>
                            </div>
                          )}
                          {a.verificationStatus !== 'PENDING' && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Verified</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Admin requests Proposals Dashboard (Mission 11 - Maker Checker queue) */}
        {adminTab === 'admin_requests' && (
          <div className="admin-grid" style={{ gridTemplateColumns: '1.2fr 1.8fr' }}>
            <div className="card">
              <h2 className="panel-title">Propose New Admin</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                Note: Proposed admins require approval from a different active admin account before they can sign up (Maker-Checker policy).
              </p>
              
              <form onSubmit={handleProposeAdmin}>
                <div className="form-group">
                  <label>Propose Email</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="proposed-admin@test.com"
                    value={proposedAdminEmail}
                    onChange={(e) => setProposedAdminEmail(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn">
                  Submit Proposal
                </button>
              </form>

              {generatedInviteLink && (
                <div style={{ marginTop: '20px', padding: '12px', background: 'rgba(16, 185, 129, 0.15)', borderRadius: '8px', border: '1px solid #10b981' }}>
                  <h4 style={{ color: '#10b981', margin: '0 0 6px 0', fontSize: '0.85rem', fontWeight: 600 }}>Redeemable Invite Link:</h4>
                  <input
                    type="text"
                    className="form-control"
                    style={{ fontSize: '0.75rem', padding: '6px', background: '#111827', color: '#10b981', border: 'none' }}
                    value={generatedInviteLink}
                    readOnly
                    onClick={(e) => (e.target as any).select()}
                  />
                  <p style={{ margin: '6px 0 0 0', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                    Share this URL link with the new admin. They can click it to complete their profile setup.
                  </p>
                </div>
              )}
            </div>

            <div className="card">
              <h2 className="panel-title">Admin Account Request Queue</h2>
              <div className="table-container">
                {adminRequests.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)' }}>No proposals queued.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Proposed Email</th>
                        <th>Created By</th>
                        <th>Status / Approved By</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminRequests.map((r) => {
                        const canApprove = r.status === 'PENDING' && r.proposedByAdminId !== userId;
                        return (
                          <tr key={r.id}>
                            <td style={{ fontWeight: 600 }}>{r.proposedEmail}</td>
                            <td>
                              <div style={{ fontSize: '0.85rem' }}>{r.proposedByAdmin?.name}</div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>({r.proposedByAdmin?.email})</div>
                            </td>
                            <td>
                              <div>
                                <span
                                  className="badge"
                                  style={{
                                    fontSize: '0.65rem',
                                    background: r.status === 'APPROVED' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                    color: r.status === 'APPROVED' ? '#10b981' : '#f59e0b',
                                    border: 'none',
                                    boxShadow: 'none',
                                  }}
                                >
                                  {r.status}
                                </span>
                              </div>
                              {r.status === 'APPROVED' && r.approvedByAdmin && (
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                  By: {r.approvedByAdmin.name}
                                </div>
                              )}
                            </td>
                            <td>
                              {r.status === 'PENDING' && (
                                <>
                                  {canApprove ? (
                                    <button
                                      className="btn"
                                      style={{ fontSize: '0.75rem', padding: '4px 8px', background: '#10b981', width: 'auto' }}
                                      onClick={() => handleApproveAdmin(r.id)}
                                    >
                                      Approve Invite
                                    </button>
                                  ) : (
                                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                      Awaiting other Admin
                                    </span>
                                  )}
                                </>
                              )}
                              {r.status === 'APPROVED' && (
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Redeemed / Complete</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Zones Tab */}
        {adminTab === 'zones' && (
          <div className="admin-grid">
            <div className="card">
              <h2 className="panel-title">Add New Zone</h2>
              <form onSubmit={handleCreateZone}>
                <div className="form-group">
                  <label>Zone Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. South Zone"
                    value={newZoneName}
                    onChange={(e) => setNewZoneName(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn">
                  Create Zone
                </button>
              </form>
            </div>

            <div className="card">
              <h2 className="panel-title">Active Zones</h2>
              <div className="table-container">
                {zones.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)' }}>No active zones configured.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Zone ID</th>
                        <th>Zone Name</th>
                        <th className="action-cell">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {zones.map((zone) => (
                        <tr key={zone.id}>
                          <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                            {zone.id.substring(0, 8)}...
                          </td>
                          <td style={{ fontWeight: 500 }}>{zone.name}</td>
                          <td className="action-cell">
                            <button
                              type="button"
                              className="btn-icon-delete"
                              onClick={() => handleDeleteZone(zone.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Pincodes mapping tab */}
        {adminTab === 'mappings' && (
          <div className="admin-grid">
            <div className="card">
              <h2 className="panel-title">Map Pincode</h2>
              <form onSubmit={handleCreateMapping}>
                <div className="form-group">
                  <label>Pincode</label>
                  <input
                    type="text"
                    className="form-control"
                    value={newPincode}
                    onChange={(e) => setNewPincode(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Shipping Zone</label>
                  <select
                    className="form-control"
                    value={newMappingZoneId}
                    onChange={(e) => setNewMappingZoneId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Zone --</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn">
                  Link Area
                </button>
              </form>
            </div>

            <div className="card">
              <h2 className="panel-title">Pincode Mappings</h2>
              <div className="table-container">
                {mappings.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)' }}>No mappings configured.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Pincode</th>
                        <th>Mapped Zone</th>
                        <th className="action-cell">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mappings.map((map) => (
                        <tr key={map.pincode}>
                          <td style={{ fontWeight: 600, fontFamily: 'monospace' }}>
                            {map.pincode}
                          </td>
                          <td>{map.zone?.name || 'Loading...'}</td>
                          <td className="action-cell">
                            <button
                              type="button"
                              className="btn-icon-delete"
                              onClick={() => handleDeleteMapping(map.pincode)}
                            >
                              Unlink
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Pricing Tab */}
        {adminTab === 'rates' && (
          <div className="card">
            <h2 className="panel-title">Configure Rate Cards</h2>
            <div className="rate-cards-grid">
              <div className="rate-card-panel">
                <div className="rate-card-header">
                  <span className="rate-card-title">B2B Rate Card</span>
                </div>
                <div className="form-group">
                  <label>Intra-Zone Rate (Per Kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={b2bIntra}
                    onChange={(e) => setB2bIntra(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Inter-Zone Rate (Per Kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={b2bInter}
                    onChange={(e) => setB2bInter(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>COD Surcharge (Fixed)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={b2bCod}
                    onChange={(e) => setB2bCod(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleUpdateRateCard('B2B')}
                >
                  Save B2B Parameters
                </button>
              </div>

              <div className="rate-card-panel">
                <div className="rate-card-header">
                  <span className="rate-card-title">B2C Rate Card</span>
                </div>
                <div className="form-group">
                  <label>Intra-Zone Rate (Per Kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={b2cIntra}
                    onChange={(e) => setB2cIntra(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Inter-Zone Rate (Per Kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={b2cInter}
                    onChange={(e) => setB2cInter(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>COD Surcharge (Fixed)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={b2cCod}
                    onChange={(e) => setB2cCod(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleUpdateRateCard('B2C')}
                >
                  Save B2C Parameters
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Render Agent View (Missions 7 & 8 Dashboard)
  if (isAgent) {
    // Determine context-gated valid next lifecycle action buttons based on status
    const renderAgentTransitionButtons = (order: Order) => {
      const current = order.status;
      
      if (current === 'ASSIGNED') {
        // Enforce weight verification gates for estimated shipments
        if (order.chargeIsEstimated) {
          if (!showVerifyForm) {
            return (
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  className="btn"
                  style={{ background: '#3b82f6' }}
                  onClick={() => setShowVerifyForm(true)}
                >
                  🚚 Verify Weight & Pickup
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ background: '#ef4444' }}
                  onClick={() => handleStatusUpdate(order.id, 'FAILED')}
                >
                  ❌ Mark Delivery Failed
                </button>
              </div>
            );
          } else {
            // Render verification input form
            return (
              <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.05)', marginTop: '8px' }}>
                <h4 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '10px', color: '#3b82f6' }}>
                  Measured Weight & Dimensions Verification
                </h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '8px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '0.75rem', marginBottom: '4px' }}>Actual Weight (Kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="form-control"
                      style={{ fontSize: '0.8rem', padding: '6px' }}
                      value={verifyWeight}
                      onChange={(e) => setVerifyWeight(e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '0.75rem', marginBottom: '4px' }}>Length (cm)</label>
                    <input
                      type="number"
                      className="form-control"
                      style={{ fontSize: '0.8rem', padding: '6px' }}
                      value={verifyLength}
                      onChange={(e) => setVerifyLength(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '0.75rem', marginBottom: '4px' }}>Breadth (cm)</label>
                    <input
                      type="number"
                      className="form-control"
                      style={{ fontSize: '0.8rem', padding: '6px' }}
                      value={verifyBreadth}
                      onChange={(e) => setVerifyBreadth(e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '0.75rem', marginBottom: '4px' }}>Height (cm)</label>
                    <input
                      type="number"
                      className="form-control"
                      style={{ fontSize: '0.8rem', padding: '6px' }}
                      value={verifyHeight}
                      onChange={(e) => setVerifyHeight(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="btn"
                    style={{ fontSize: '0.75rem', padding: '6px 12px', background: '#3b82f6', width: 'auto' }}
                    onClick={() => handleVerifyAndPickup(order.id)}
                  >
                    Confirm Weight & Pickup
                  </button>
                  <button
                    className="btn btn-secondary"
                    style={{ fontSize: '0.75rem', padding: '6px 12px', width: 'auto' }}
                    onClick={() => setShowVerifyForm(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            );
          }
        } else {
          // Standard customer order: skip verification gate
          return (
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                className="btn"
                style={{ background: '#3b82f6' }}
                onClick={() => handleStatusUpdate(order.id, 'PICKED_UP')}
              >
                🚚 Pickup Package
              </button>
              <button
                className="btn btn-secondary"
                style={{ background: '#ef4444' }}
                onClick={() => handleStatusUpdate(order.id, 'FAILED')}
              >
                ❌ Mark Delivery Failed
              </button>
            </div>
          );
        }
      }

      if (current === 'PICKED_UP') {
        return (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              className="btn"
              style={{ background: '#f59e0b' }}
              onClick={() => handleStatusUpdate(order.id, 'IN_TRANSIT')}
            >
              🚀 Start Transit
            </button>
            <button
              className="btn btn-secondary"
              style={{ background: '#ef4444' }}
              onClick={() => handleStatusUpdate(order.id, 'FAILED')}
            >
              ❌ Mark Delivery Failed
            </button>
          </div>
        );
      }

      if (current === 'IN_TRANSIT') {
        return (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              className="btn"
              style={{ background: '#8b5cf6' }}
              onClick={() => handleStatusUpdate(order.id, 'OUT_FOR_DELIVERY')}
            >
              📍 Set Out for Delivery
            </button>
            <button
              className="btn btn-secondary"
              style={{ background: '#ef4444' }}
              onClick={() => handleStatusUpdate(order.id, 'FAILED')}
            >
              ❌ Mark Delivery Failed
            </button>
          </div>
        );
      }

      if (current === 'OUT_FOR_DELIVERY') {
        return (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              className="btn"
              style={{ background: '#10b981' }}
              onClick={() => handleStatusUpdate(order.id, 'DELIVERED')}
            >
              ✅ Confirm Delivered
            </button>
            <button
              className="btn btn-secondary"
              style={{ background: '#ef4444' }}
              onClick={() => handleStatusUpdate(order.id, 'FAILED')}
            >
              ❌ Mark Delivery Failed
            </button>
          </div>
        );
      }

      return (
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          No further lifecycle actions available (Terminal state reached).
        </p>
      );
    };

    return (
      <div className="container" style={{ maxWidth: '1150px' }}>
        {/* Header */}
        <div className="dashboard-header">
          <div className="user-profile">
            <div className="avatar" style={{ background: '#8b5cf6' }}>A</div>
            <div className="user-details">
              <div className="user-name">{userName} ({userEmail})</div>
              <div className="user-role">Agent Logistics Portal</div>
            </div>
          </div>
          <button className="btn btn-secondary btn-logout" onClick={handleLogout}>
            Sign Out
          </button>
        </div>

        {/* Alerts */}
        {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}
        {successMsg && <div className="alert alert-success">{successMsg}</div>}

        <div className="admin-grid" style={{ gridTemplateColumns: '1.2fr 1.8fr' }}>
          {/* Assigned Deliveries List */}
          <div className="card">
            <h2 className="panel-title">Assigned Shipments</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {orders.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', padding: '10px 0' }}>No active deliveries assigned to you.</p>
              ) : (
                orders.map((o) => (
                  <div
                    key={o.id}
                    className={`list-item ${selectedOrder?.id === o.id ? 'active' : ''}`}
                    style={{
                      padding: '16px',
                      borderRadius: '12px',
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: selectedOrder?.id === o.id ? '1px solid #8b5cf6' : '1px solid rgba(255, 255, 255, 0.05)',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                    }}
                    onClick={() => setSelectedOrder(o)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '0.85rem' }}>
                        ID: {o.id.substring(0, 8)}...
                      </span>
                      <span
                        className="badge"
                        style={{
                          fontSize: '0.65rem',
                          background:
                            o.status === 'DELIVERED'
                              ? 'rgba(16, 185, 129, 0.2)'
                              : o.status === 'FAILED'
                              ? 'rgba(239, 68, 68, 0.2)'
                              : 'rgba(59, 130, 246, 0.2)',
                          color:
                            o.status === 'DELIVERED'
                              ? '#10b981'
                              : o.status === 'FAILED'
                              ? '#ef4444'
                              : '#3b82f6',
                          border: 'none',
                          boxShadow: 'none',
                        }}
                      >
                        {o.status}
                      </span>
                    </div>
                    <div style={{ marginTop: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      Route: {o.pickupPincode} ➜ {o.dropPincode}
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Billable: {o.billableWeight.toFixed(1)} Kg | Charge: ₹{o.charge} ({o.paymentType})
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Delivery Detail & Cronological Append-only History timelines */}
          <div className="card">
            {selectedOrder ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div>
                  <h2 className="panel-title" style={{ margin: 0 }}>Shipment Details</h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontFamily: 'monospace' }}>
                    Reference UUID: {selectedOrder.id}
                  </p>
                </div>

                {/* Status transitions control panel (renders ONLY valid next actions) */}
                <div style={{ border: '1px dashed rgba(139, 92, 246, 0.3)', padding: '16px', borderRadius: '12px', background: 'rgba(139, 92, 246, 0.02)' }}>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 600, marginTop: 0, marginBottom: '12px', color: '#a78bfa' }}>
                    Available Actions
                  </h3>
                  {renderAgentTransitionButtons(selectedOrder)}
                </div>

                {/* Details Breakdown */}
                <div className="meta-info" style={{ border: 'none', paddingTop: 0 }}>
                  <div className="meta-row">
                    <span className="meta-label">Customer Name:</span>
                    <span className="meta-value">{selectedOrder.customer?.name}</span>
                  </div>
                  <div className="meta-row">
                    <span className="meta-label">Customer Contact:</span>
                    <span className="meta-value">{selectedOrder.customer?.email}</span>
                  </div>
                  <div className="meta-row">
                    <span className="meta-label">Package Dimensions:</span>
                    <span className="meta-value">
                      {selectedOrder.length} x {selectedOrder.breadth} x {selectedOrder.height} cm
                    </span>
                  </div>
                  <div className="meta-row">
                    <span className="meta-label">Billable Weight:</span>
                    <span className="meta-value">{selectedOrder.billableWeight.toFixed(2)} Kg</span>
                  </div>
                  <div className="meta-row">
                    <span className="meta-label">Amount Payable:</span>
                    <span className="meta-value" style={{ fontWeight: 600, color: '#10b981' }}>
                      ₹{selectedOrder.charge.toFixed(2)} ({selectedOrder.paymentType})
                    </span>
                  </div>
                  <div className="meta-row">
                    <span className="meta-label">Charge Type:</span>
                    <span className="meta-value" style={{ fontWeight: 600, color: selectedOrder.chargeIsEstimated ? '#f59e0b' : '#10b981' }}>
                      {selectedOrder.chargeIsEstimated ? 'Estimated (Needs Verification at Pickup)' : 'Verified / Confirmed Rate'}
                    </span>
                  </div>
                </div>

                {/* Timeline status history - chronological append-only */}
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '16px' }}>
                    Tracking Timeline (Append-Only Audit)
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 ? (
                      selectedOrder.statusHistory
                        .slice() // Copy array
                        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()) // Chronological order
                        .map((history, idx) => (
                          <div
                            key={history.id}
                            style={{
                              display: 'flex',
                              gap: '12px',
                              position: 'relative',
                            }}
                          >
                            {/* Connecting line helper */}
                            {idx < (selectedOrder.statusHistory?.length || 0) - 1 && (
                              <div
                                style={{
                                  position: 'absolute',
                                  left: '7px',
                                  top: '18px',
                                  bottom: '-18px',
                                  width: '2px',
                                  background: 'rgba(255, 255, 255, 0.08)',
                                }}
                              />
                            )}

                            {/* Bullet */}
                            <div
                              style={{
                                width: '16px',
                                height: '16px',
                                borderRadius: '50%',
                                background:
                                  history.status === 'DELIVERED'
                                    ? '#10b981'
                                    : history.status === 'FAILED'
                                    ? '#ef4444'
                                    : '#3b82f6',
                                border: '3px solid rgba(0, 0, 0, 0.3)',
                                zIndex: 1,
                              }}
                            />

                            {/* Log details */}
                            <div style={{ fontSize: '0.85rem' }}>
                              <div style={{ fontWeight: 600 }}>
                                {history.status} — {history.notes || 'No description'}
                              </div>
                              <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: '2px' }}>
                                By {history.actor} ({history.actorRole}) • {new Date(history.timestamp).toLocaleString()}
                              </div>
                            </div>
                          </div>
                        ))
                    ) : (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No tracking logs linked.</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: 'var(--text-muted)', minHeight: '300px' }}>
                <p>Select a shipment from the left panel to manage tracking status.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Render Customer View
  return (
    <div className="container">
      {/* Header */}
      <div className="dashboard-header">
        <div className="user-profile">
          <div className="avatar">C</div>
          <div className="user-details">
            <div className="user-name">{userName} ({userEmail})</div>
            <div className="user-role">Customer Self-Serve Portal</div>
          </div>
        </div>
        <button className="btn btn-secondary btn-logout" onClick={handleLogout}>
          Sign Out
        </button>
      </div>

      {/* Alerts */}
      {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      {/* Tabs Selection */}
      <div className="tab-container">
        <button
          className={`tab-btn ${customerTab === 'my_orders' ? 'active' : ''}`}
          onClick={() => setCustomerTab('my_orders')}
        >
          My Shipments
        </button>
        <button
          className={`tab-btn ${customerTab === 'create_order_cust' ? 'active' : ''}`}
          onClick={() => setCustomerTab('create_order_cust')}
        >
          Book Delivery
        </button>
      </div>

      {/* Customer place order */}
      {customerTab === 'create_order_cust' && renderOrderForm()}

      {/* Customer view shipments */}
      {customerTab === 'my_orders' && (
        <div className="card">
          <h2 className="panel-title">Your Shipment Status</h2>
          <div className="table-container">
            {orders.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>You haven't booked any shipments yet.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Route</th>
                    <th>Weight</th>
                    <th>Charge</th>
                    <th>Payment</th>
                    <th>Status & Agent</th>
                    <th>Booked On</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => {
                    const isPending = o.pendingAssignment;
                    return (
                      <tr key={o.id}>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                          {o.id.substring(0, 8)}...
                        </td>
                        <td>
                          <span style={{ fontWeight: 600 }}>{o.pickupPincode}</span> ➜{' '}
                          <span style={{ fontWeight: 600 }}>{o.dropPincode}</span>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {o.pickupZone?.name || 'Intra'} Zone relations
                          </div>
                        </td>
                        <td>{o.billableWeight.toFixed(2)} Kg</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>₹{o.charge.toFixed(2)}</div>
                        </td>
                        <td>{o.paymentType}</td>
                        <td>
                          {isPending ? (
                            <span
                              className="badge animate-pulse"
                              style={{
                                fontSize: '0.75rem',
                                background: 'linear-gradient(135deg, #f59e0b, #b45309)',
                                color: '#fff',
                                boxShadow: 'none',
                                border: 'none'
                              }}
                            >
                              Awaiting assignment
                            </span>
                          ) : (
                            <div>
                              <span style={{ color: o.status === 'FAILED' ? '#ef4444' : '#3b82f6', fontWeight: 600, fontSize: '0.85rem' }}>
                                {o.status}
                              </span>
                              <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                Agent: {o.assignedAgent?.user.name || 'Unassigned'}
                              </div>

                              {/* Reschedule control (Mission 9) */}
                              {o.status === 'FAILED' && (
                                <div style={{ marginTop: '8px', padding: '6px', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '8px', border: '1px dashed rgba(239, 68, 68, 0.15)' }}>
                                  {o.rescheduleCount < 3 ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                      <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Reschedule attempt {o.rescheduleCount}/3</span>
                                      <div style={{ display: 'flex', gap: '4px' }}>
                                        <input
                                          type="date"
                                          className="form-control"
                                          style={{ fontSize: '0.7rem', padding: '2px 4px', height: 'auto', width: '120px' }}
                                          value={selectedRescheduleDateMap[o.id] || ''}
                                          min={new Date(Date.now() + 86400000).toISOString().split('T')[0]} // limit to future dates
                                          onChange={(e) =>
                                            setSelectedRescheduleDateMap({
                                              ...selectedRescheduleDateMap,
                                              [o.id]: e.target.value,
                                            })
                                          }
                                        />
                                        <button
                                          className="btn"
                                          style={{ fontSize: '0.7rem', padding: '2px 6px', height: 'auto', background: '#3b82f6', width: 'auto' }}
                                          onClick={() => handleReschedule(o.id, selectedRescheduleDateMap[o.id])}
                                        >
                                          Resched
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <span style={{ fontSize: '0.7rem', color: '#ef4444', fontWeight: 500 }}>
                                      ⚠️ Maximum 3 reschedules reached. Please contact customer support.
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td>{new Date(o.createdAt).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
