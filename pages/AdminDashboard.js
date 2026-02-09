import React, { useState, useEffect, useCallback, useMemo } from 'react';
import FormViewer from './FormViewer';
import './AdminDashboard.css';

// ==================== MODAL COMPONENTS ====================

const AddUserModal = React.memo(({ 
  show, 
  onClose, 
  newUser, 
  setNewUser,
  availableSubdepartments,
  departmentStructure,
  passwordError,
  setPasswordError,
  passwordStrength,
  setPasswordStrength,
  handleAddUser,
  API_BASE_URL
}) => {
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [isCheckingHead, setIsCheckingHead] = useState(false);
  const [headCheckResult, setHeadCheckResult] = useState(null);

  useEffect(() => {
    if (!newUser._id) {
      setShowPasswordFields(true);
    } else {
      setShowPasswordFields(false);
    }
  }, [newUser._id]);

  useEffect(() => {
    // Check for existing head when department/subdepartment changes
    if (newUser.subdepartment && (newUser.role === 'head' || newUser.isSubDeptHead)) {
      checkExistingHead();
    } else {
      setHeadCheckResult(null);
    }
  }, [newUser.department, newUser.subdepartment, newUser.role, newUser.isSubDeptHead]);

  const checkExistingHead = async () => {
    if (!newUser.department || !newUser.subdepartment) return;
    
    setIsCheckingHead(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/users/check-head/${newUser.department}/${newUser.subdepartment}`
      );
      const result = await response.json();
      if (result.success) {
        setHeadCheckResult(result);
      }
    } catch (error) {
      console.error('Error checking head:', error);
    } finally {
      setIsCheckingHead(false);
    }
  };

  if (!show) return null;

  const handleLocalClose = () => {
    onClose();
    setPasswordError('');
    setPasswordStrength('');
    setShowPasswordFields(false);
    setHeadCheckResult(null);
  };

  const checkPasswordStrength = (password) => {
    if (!password) return '';
    
    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    
    if (strength < 3) return 'Weak';
    if (strength < 5) return 'Good';
    return 'Strong';
  };

  const handlePasswordChange = (e) => {
    const password = e.target.value;
    setNewUser(prev => ({ ...prev, password }));
    setPasswordStrength(checkPasswordStrength(password));
    
    if (newUser.confirmPassword && password === newUser.confirmPassword) {
      setPasswordError('');
    }
  };

  const handleConfirmPasswordChange = (e) => {
    const confirmPassword = e.target.value;
    setNewUser(prev => ({ ...prev, confirmPassword }));
    if (newUser.password !== confirmPassword) {
      setPasswordError('Passwords do not match');
    } else {
      setPasswordError('');
    }
  };

  const togglePasswordFields = () => {
    setShowPasswordFields(!showPasswordFields);
    if (showPasswordFields) {
      setNewUser(prev => ({ 
        ...prev, 
        password: '', 
        confirmPassword: '' 
      }));
      setPasswordError('');
      setPasswordStrength('');
    }
  };

  const handleSubmit = () => {
    // Check if trying to set as head when one already exists
    if (headCheckResult && headCheckResult.hasHead && 
        (newUser.role === 'head' || newUser.isSubDeptHead) && !newUser._id) {
      if (!window.confirm(
        `⚠️ ${newUser.subdepartment} already has a head: ${headCheckResult.existingHead.name}\n\n` +
        `Do you want to proceed anyway? The existing head will be replaced.`
      )) {
        return;
      }
    }
    handleAddUser();
  };

  const showHeadWarning = headCheckResult && headCheckResult.hasHead && 
                         (newUser.role === 'head' || newUser.isSubDeptHead);

  return (
    <div className="ramodal-overlay" onClick={handleLocalClose}>
      <div className="modal-content large" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>👥 {newUser._id ? 'Edit User' : 'Add New User'}</h2>
          <button className="modal-close" onClick={handleLocalClose}>
            ×
          </button>
        </div>
        
        <div className="modal-body">
          <div className="form-row">
            <div className="form-group">
              <label>Full Name *</label>
              <input
                type="text"
                value={newUser.name}
                onChange={(e) => setNewUser(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter full name"
                required
              />
            </div>
            <div className="form-group">
              <label>Email Address *</label>
              <input
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser(prev => ({ ...prev, email: e.target.value }))}
                placeholder="user@company.com"
                required
              />
            </div>
          </div>
          
          <div className="form-row">
            <div className="form-group">
              <label>Employee ID *</label>
              <input
                type="text"
                value={newUser.employeeId}
                onChange={(e) => setNewUser(prev => ({ ...prev, employeeId: e.target.value.toUpperCase() }))}
                placeholder="EMP001"
                required
              />
            </div>
            <div className="form-group">
              <label>Status *</label>
              <select
                value={newUser.status}
                onChange={(e) => setNewUser(prev => ({ ...prev, status: e.target.value }))}
                required
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="pending">Pending</option>
                <option value="on-leave">On Leave</option>
              </select>
            </div>
          </div>
          
          {!newUser._id ? (
            <div className="form-row">
              <div className="form-group">
                <label>Password *</label>
                <input
                  type="password"
                  value={newUser.password}
                  onChange={handlePasswordChange}
                  placeholder="Enter password"
                  required
                  minLength={8}
                />
                {newUser.password && (
                  <div className={`password-strength ${passwordStrength.toLowerCase()}`}>
                    Password Strength: {passwordStrength}
                    {newUser.password.length < 8 && " (Minimum 8 characters)"}
                  </div>
                )}
              </div>
              <div className="form-group">
                <label>Confirm Password *</label>
                <input
                  type="password"
                  value={newUser.confirmPassword}
                  onChange={handleConfirmPasswordChange}
                  placeholder="Confirm password"
                  required
                  minLength={8}
                />
              </div>
            </div>
          ) : (
            <div className="password-change-section">
              <div className="form-row">
                <div className="form-group full-width">
                  <button 
                    type="button"
                    className="insa-btn secondary change-password-btn"
                    onClick={togglePasswordFields}
                  >
                    {showPasswordFields ? '❌ Cancel Password Change' : '🔐 Change Password'}
                  </button>
                </div>
              </div>
              
              {showPasswordFields && (
                <div className="form-row">
                  <div className="form-group">
                    <label>New Password</label>
                    <input
                      type="password"
                      value={newUser.password}
                      onChange={handlePasswordChange}
                      placeholder="Enter new password (optional)"
                      minLength={8}
                    />
                    {newUser.password && (
                      <div className={`password-strength ${passwordStrength.toLowerCase()}`}>
                        Password Strength: {passwordStrength}
                        {newUser.password.length < 8 && " (Minimum 8 characters)"}
                      </div>
                    )}
                  </div>
                  <div className="form-group">
                    <label>Confirm New Password</label>
                    <input
                      type="password"
                      value={newUser.confirmPassword}
                      onChange={handleConfirmPasswordChange}
                      placeholder="Confirm new password"
                      minLength={8}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
          
          {passwordError && (
            <div className="error-message">
              ⚠️ {passwordError}
            </div>
          )}
          
          <div className="form-row">
            <div className="form-group">
              <label>Department *</label>
              <select
                value={newUser.department}
                onChange={(e) => setNewUser(prev => ({ 
                  ...prev, 
                  department: e.target.value,
                  subdepartment: ''
                }))}
                required
              >
                <option value="">Select Department</option>
                {Object.keys(departmentStructure).map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Subdepartment</label>
              <select
                value={newUser.subdepartment}
                onChange={(e) => setNewUser(prev => ({ 
                  ...prev, 
                  subdepartment: e.target.value,
                  isSubDeptHead: false
                }))}
                disabled={!newUser.department}
              >
                <option value="">Select Subdepartment</option>
                {availableSubdepartments.map(subdept => (
                  <option key={subdept} value={subdept}>
                    {subdept === 'HEAD' ? '👑 HEAD (Department Head)' : subdept}
                  </option>
                ))}
              </select>
            </div>
          </div>
          
          <div className="form-row">
            <div className="form-group">
              <label>Role *</label>
              <select
                value={newUser.role}
                onChange={(e) => {
                  const role = e.target.value;
                  setNewUser(prev => ({ 
                    ...prev, 
                    role: role,
                    isSubDeptHead: role === 'head' ? true : prev.isSubDeptHead
                  }));
                }}
                required
              >
                <option value="requester">Requester</option>
                <option value="approver">Approver</option>
                <option value="supervisor">Supervisor</option>
                <option value="head">Head</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="form-group">
              <label>Phone Number</label>
              <input
                type="tel"
                value={newUser.phone || ''}
                onChange={(e) => setNewUser(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="+1234567890"
              />
            </div>
          </div>

          {newUser.subdepartment && newUser.subdepartment !== 'HEAD' && 
           ['supervisor', 'head', 'admin'].includes(newUser.role) && (
            <div className="form-row">
              <div className="form-group full-width">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={newUser.isSubDeptHead || false}
                    onChange={(e) => setNewUser(prev => ({ 
                      ...prev, 
                      isSubDeptHead: e.target.checked 
                    }))}
                  />
                  <span className="checkbox-label-text">
                    👑 Set as Sub-department Head for {newUser.subdepartment}
                  </span>
                </label>
                <small className="hint">
                  Only one user can be Sub-department Head per sub-department
                </small>
              </div>
            </div>
          )}

          {showHeadWarning && (
            <div className="warning-message">
              ⚠️ {newUser.subdepartment} already has a head: {headCheckResult.existingHead.name} 
              ({headCheckResult.existingHead.email})
            </div>
          )}

          {isCheckingHead && (
            <div className="info-message">
              🔍 Checking for existing department head...
            </div>
          )}
        </div>
        
        <div className="modal-footer">
          <button 
            className="insa-btn secondary"
            onClick={handleLocalClose}
          >
            Cancel
          </button>
          <button 
            className="insa-btn primary"
            onClick={handleSubmit}
            disabled={!!passwordError || !newUser.name || !newUser.email || 
                     !newUser.employeeId || (!newUser._id && !newUser.password) || 
                     !newUser.department || !newUser.role}
          >
            {newUser._id ? 'Update User' : 'Create User'}
          </button>
        </div>
      </div>
    </div>
  );
});

const RequestDetailsModal = React.memo(({
  show,
  onClose,
  request,
  handleRequestAction,
  departmentStructure,
  user
}) => {
  const [actionComment, setActionComment] = useState('');
  const [targetSubdepartment, setTargetSubdepartment] = useState('');
  const [selectedAction, setSelectedAction] = useState('');
  const [availableSubdepartments, setAvailableSubdepartments] = useState([]);

  useEffect(() => {
    if (request?.requesterDepartment) {
      setAvailableSubdepartments(
        departmentStructure[request.requesterDepartment]?.filter(
          sub => sub !== 'HEAD' && sub !== request.requesterSubdepartment
        ) || []
      );
    }
  }, [request, departmentStructure]);

  if (!show || !request) return null;

  const getStatusBadge = (status) => {
    const statusMap = {
      'pending': { label: 'Pending', color: 'warning' },
      'under-review': { label: 'Under Review', color: 'info' },
      'completed': { label: 'Completed', color: 'success' },
      'rejected': { label: 'Rejected', color: 'danger' },
      'returned': { label: 'Returned', color: 'secondary' },
      'cancelled': { label: 'Cancelled', color: 'dark' }
    };
    
    if (status.includes('under-')) {
      const subdept = status.replace('under-', '').replace('-review', '');
      return { label: `Under ${subdept.toUpperCase()} Review`, color: 'info' };
    }
    if (status.includes('forwarded-to-')) {
      const target = status.replace('forwarded-to-', '');
      return { label: `Forwarded to ${target.toUpperCase()}`, color: 'primary' };
    }
    
    return statusMap[status] || { label: status, color: 'secondary' };
  };

  const statusInfo = getStatusBadge(request.status);

  const handleActionSubmit = (action) => {
    if (action === 'forward' && !targetSubdepartment) {
      alert('Please select a target sub-department for forwarding');
      return;
    }

    if ((action === 'return' || action === 'reject') && !actionComment.trim()) {
      alert('Please provide a comment for this action');
      return;
    }

    handleRequestAction(request._id, action, actionComment, targetSubdepartment);
    setActionComment('');
    setTargetSubdepartment('');
    setSelectedAction('');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content x-large" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📋 Request Details</h2>
          <button className="modal-close" onClick={onClose}>
            ×
          </button>
        </div>
        
        <div className="modal-body">
          <div className="request-details">
            <div className="request-header">
              <div className="request-title">
                <h3>{request.formName}</h3>
                <span className={`status-badge ${statusInfo.color}`}>
                  {statusInfo.label}
                </span>
              </div>
              <div className="request-meta">
                <span className="request-id">ID: {request._id?.substring(0, 8)}...</span>
                <span className="request-date">
                  Created: {new Date(request.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>

            <div className="request-info-grid">
              <div className="info-section">
                <h4>📝 Form Information</h4>
                <div className="info-item">
                  <label>Form Type:</label>
                  <span>{request.formType || 'N/A'}</span>
                </div>
                <div className="info-item">
                  <label>Priority:</label>
                  <span className={`priority-badge ${request.priority}`}>
                    {request.priority}
                  </span>
                </div>
                <div className="info-item">
                  <label>Form ID:</label>
                  <span>{request.formId || 'N/A'}</span>
                </div>
              </div>

              <div className="info-section">
                <h4>👤 Requester Information</h4>
                <div className="info-item">
                  <label>Name:</label>
                  <span>{request.requesterName}</span>
                </div>
                <div className="info-item">
                  <label>Email:</label>
                  <span>{request.requesterEmail}</span>
                </div>
                <div className="info-item">
                  <label>Department:</label>
                  <span>{request.requesterDepartment} / {request.requesterSubdepartment}</span>
                </div>
              </div>

              <div className="info-section">
                <h4>📊 Current Status</h4>
                <div className="info-item">
                  <label>Current Department:</label>
                  <span>{request.currentDepartment || request.requesterDepartment}</span>
                </div>
                <div className="info-item">
                  <label>Current Sub-department:</label>
                  <span>{request.currentSubdepartment || request.requesterSubdepartment}</span>
                </div>
                <div className="info-item">
                  <label>Assigned To:</label>
                  <span>{request.assignedToSubdepartment || 'Not assigned'}</span>
                </div>
                <div className="info-item">
                  <label>Forwarded To:</label>
                  <span>{request.forwardedToSubdepartment || 'Not forwarded'}</span>
                </div>
              </div>
            </div>

            {request.formData && Object.keys(request.formData).length > 0 && (
              <div className="info-section">
                <h4>📄 Form Data</h4>
                <div className="form-data-display">
                  {Object.entries(request.formData).map(([key, value]) => (
                    <div key={key} className="form-data-item">
                      <label>{key}:</label>
                      <span>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {request.approvalHistory && request.approvalHistory.length > 0 && (
              <div className="info-section">
                <h4>📜 Approval History</h4>
                <div className="timeline">
                  {request.approvalHistory.map((entry, index) => (
                    <div key={index} className="timeline-item">
                      <div className="timeline-marker">
                        {entry.action === 'submitted' && '📥'}
                        {entry.action === 'approved' && '✅'}
                        {entry.action === 'rejected' && '❌'}
                        {entry.action === 'returned' && '↩️'}
                        {entry.action === 'forwarded' && '➡️'}
                        {entry.action === 'completed' && '🏁'}
                        {entry.action === 'activated' && '🔓'}
                      </div>
                      <div className="timeline-content">
                        <div className="timeline-header">
                          <strong>{entry.action.toUpperCase()}</strong>
                          <span className="timeline-time">
                            {new Date(entry.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <div className="timeline-details">
                          <div>
                            <strong>By:</strong> {entry.decidedBy?.name} ({entry.decidedBy?.role})
                          </div>
                          <div>
                            <strong>Department:</strong> {entry.department} / {entry.subdepartment}
                          </div>
                          {entry.comment && (
                            <div>
                              <strong>Comment:</strong> {entry.comment}
                            </div>
                          )}
                          {entry.targetSubdepartment && (
                            <div>
                              <strong>Forwarded to:</strong> {entry.targetSubdepartment}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="info-section">
              <h4>⚡ Admin Actions</h4>
              
              <div className="admin-actions-info">
                <p className="admin-info">👑 <strong>Admin Power:</strong> You can override any workflow status</p>
              </div>
              
              <div className="action-selection">
                <select 
                  value={selectedAction}
                  onChange={(e) => setSelectedAction(e.target.value)}
                  className="action-select"
                >
                  <option value="">Select an action...</option>
                  <option value="force-complete">✅ Force Complete Request</option>
                  <option value="force-reject">❌ Force Reject Request</option>
                  <option value="force-return">↩️ Force Return for Modification</option>
                  <option value="forward">➡️ Forward to Another Sub-department</option>
                </select>
              </div>

              {selectedAction === 'forward' && (
                <div className="forward-section">
                  <h5>Forward to:</h5>
                  <select 
                    value={targetSubdepartment}
                    onChange={(e) => setTargetSubdepartment(e.target.value)}
                    className="subdept-select"
                  >
                    <option value="">Select sub-department</option>
                    {availableSubdepartments.map(subdept => (
                      <option key={subdept} value={subdept}>{subdept}</option>
                    ))}
                  </select>
                </div>
              )}

              {(selectedAction === 'force-return' || selectedAction === 'force-reject') && (
                <div className="comment-section">
                  <h5>Comment/Reason (required):</h5>
                  <textarea
                    value={actionComment}
                    onChange={(e) => setActionComment(e.target.value)}
                    placeholder="Enter reason for this action..."
                    rows="3"
                    className="comment-textarea"
                    required
                  />
                </div>
              )}

              {selectedAction && (
                <div className="admin-actions-buttons">
                  <button 
                    className="insa-btn secondary"
                    onClick={() => {
                      setSelectedAction('');
                      setActionComment('');
                      setTargetSubdepartment('');
                    }}
                  >
                    Cancel
                  </button>
                  <button 
                    className={`insa-btn ${
                      selectedAction === 'force-complete' ? 'success' :
                      selectedAction === 'force-reject' ? 'danger' :
                      selectedAction === 'force-return' ? 'warning' : 'primary'
                    }`}
                    onClick={() => handleActionSubmit(selectedAction)}
                    disabled={
                      (selectedAction === 'forward' && !targetSubdepartment) ||
                      ((selectedAction === 'force-return' || selectedAction === 'force-reject') && !actionComment.trim())
                    }
                  >
                    {selectedAction === 'force-complete' && '✅ Force Complete'}
                    {selectedAction === 'force-reject' && '❌ Force Reject'}
                    {selectedAction === 'force-return' && '↩️ Force Return'}
                    {selectedAction === 'forward' && `➡️ Forward to ${targetSubdepartment}`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button className="insa-btn secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
});
// ==================== FORM VIEWER MODAL ====================
// ==================== FORM VIEWER MODAL ====================

const FormViewerModal = React.memo(({
  show,
  onClose,
  request,
  user,
  API_BASE_URL
}) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState(null);

  // Fetch form data when modal opens
  useEffect(() => {
    if (show && request) {
      fetchFormData();
    }
  }, [show, request]);

  const fetchFormData = async () => {
    if (!request || !request._id) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/requests/${request._id}`);
      const result = await response.json();
      
      if (result.success) {
        setFormData(result.data.formData || {});
      } else {
        setFormData(request.formData || {});
      }
    } catch (error) {
      console.error('Error fetching form data:', error);
      setFormData(request.formData || {});
    } finally {
      setLoading(false);
    }
  };

  if (!show || !request) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content fullscreen" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📄 {request.formName} - Form View</h2>
          <button className="modal-close" onClick={onClose}>
            ×
          </button>
        </div>
        
        <div className="modal-body" style={{ padding: 0, height: 'calc(100vh - 120px)' }}>
          {loading ? (
            <div className="loading">
              <div className="loading-spinner"></div>
              <p>Loading form data...</p>
            </div>
          ) : formData ? (
            <FormViewer
              formId={request.formId}
              formData={formData}
              user={user}
              readOnly={true}
              onBack={onClose}
              requestStatus={request.status}
              requestId={request._id}
            />
          ) : (
            <div className="error-message">
              <p>Unable to load form data</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

// Helper functions for displaying form data
const formatFieldLabel = (label) => {
  // Convert camelCase or snake_case to readable text
  return label
    .replace(/_/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase())
    .trim();
};

const renderFieldValue = (value) => {
  if (value === null || value === undefined) return 'N/A';
  
  if (typeof value === 'object') {
    if (Array.isArray(value)) {
      return value.length > 0 
        ? value.join(', ') 
        : 'None';
    }
    return JSON.stringify(value, null, 2);
  }
  
  return String(value);
};

// ==================== MAIN ADMIN DASHBOARD COMPONENT ====================

const AdminDashboard = ({ user, activeTab, apiBaseUrl }) => {
  console.log('=== AdminDashboard Props ===');
  console.log('User:', user?.name, user?.role);
  console.log('Active Tab:', activeTab);
  console.log('API Base URL:', apiBaseUrl);
  
  // States
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [selectedRequests, setSelectedRequests] = useState([]);
  const [bulkAction, setBulkAction] = useState('');
  
  // Modal states
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showRequestDetails, setShowRequestDetails] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  // Add to your existing states
const [showFormViewer, setShowFormViewer] = useState(false);
const [selectedFormRequest, setSelectedFormRequest] = useState(null);
  // User form state
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    employeeId: '',
    department: '',
    subdepartment: '',
    role: 'requester',
    status: 'active',
    isSubDeptHead: false,
    phone: ''
  });
  
  // Validation states
  const [passwordError, setPasswordError] = useState('');
  const [passwordStrength, setPasswordStrength] = useState('');
  
  // Filter states
  const [requestFilters, setRequestFilters] = useState({
    status: 'all',
    department: 'all',
    subdepartment: 'all',
    priority: 'all',
    search: ''
  });
  const [userFilters, setUserFilters] = useState({
    role: 'all',
    department: 'all',
    status: 'all',
    search: ''
  });
  
  // Loading states
  const [loading, setLoading] = useState({
    users: false,
    requests: false
  });

  // Statistics states
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRequests: 0,
    activeUsers: 0,
    pendingRequests: 0,
    inReviewRequests: 0,
    completedRequests: 0,
    rejectedRequests: 0,
    forwardedRequests: 0,
    returnedRequests: 0,
    cancelledRequests: 0
  });

  // Department structure
  const departmentStructure = {
    'IAS': ['HEAD', 'CGP', 'AEAD', 'CACDD', 'CAC', 'GPSEC'],
    'DG': ['HEAD', 'CAD', 'PLDC', 'BDPDC', 'OSC', 'OTSC', 'CEC'],
    'IWIS': ['HEAD', 'CDD', 'CIC'],
    'ISS': ['HEAD', 'CSD'],
    'DPIS': ['HEAD', 'PRD', 'NPD', 'IC', 'AS']
  };

  // API base URL - use prop if provided, otherwise default
  const API_BASE_URL = apiBaseUrl || 'http://localhost:5001/api';

  // Helper functions
  const getRoleBadge = (role) => {
    const roles = {
      admin: { emoji: '👑', class: 'role-admin' },
      head: { emoji: '🎖️', class: 'role-head' },
      supervisor: { emoji: '👨‍💼', class: 'role-supervisor' },
      approver: { emoji: '👨‍⚖️', class: 'role-approver' },
      requester: { emoji: '👤', class: 'role-requester' }
    };
    const config = roles[role] || roles.requester;
    return <span className={`role-badge ${config.class}`}>{config.emoji} {role}</span>;
  };

  const getStatusBadge = (status) => {
    const statuses = {
      active: { emoji: '🟢', class: 'status-active' },
      inactive: { emoji: '⚫', class: 'status-inactive' },
      pending: { emoji: '🟡', class: 'status-pending' },
      'on-leave': { emoji: '🏖️', class: 'status-leave' }
    };
    const config = statuses[status] || statuses.inactive;
    return <span className={`status-badge ${config.class}`}>{config.emoji} {status}</span>;
  };

  const getRequestStatusBadge = (status) => {
    const statusMap = {
      'pending': { label: 'Pending', emoji: '⏳', class: 'request-pending' },
      'completed': { label: 'Completed', emoji: '✅', class: 'request-completed' },
      'rejected': { label: 'Rejected', emoji: '❌', class: 'request-rejected' },
      'returned': { label: 'Returned', emoji: '↩️', class: 'request-returned' },
      'cancelled': { label: 'Cancelled', emoji: '🚫', class: 'request-cancelled' }
    };
    
    let config;
    
    if (status.includes('under-')) {
      const subdept = status.replace('under-', '').replace('-review', '');
      config = { label: `Under ${subdept.toUpperCase()} Review`, emoji: '🔍', class: 'request-review' };
    } else if (status.includes('forwarded-to-')) {
      const target = status.replace('forwarded-to-', '');
      config = { label: `Forwarded to ${target.toUpperCase()}`, emoji: '➡️', class: 'request-forwarded' };
    } else {
      config = statusMap[status] || { label: status, emoji: '❓', class: 'request-unknown' };
    }
    
    return (
      <span className={`request-status-badge ${config.class}`}>
        {config.emoji} {config.label}
      </span>
    );
  };

  const getPriorityBadge = (priority) => {
    const priorities = {
      urgent: { label: 'Urgent', class: 'priority-urgent' },
      high: { label: 'High', class: 'priority-high' },
      medium: { label: 'Medium', class: 'priority-medium' },
      low: { label: 'Low', class: 'priority-low' }
    };
    const config = priorities[priority] || priorities.medium;
    
    return (
      <span className={`priority-badge ${config.class}`}>
        ⚠️ {config.label}
      </span>
    );
  };

  // ✅ CORRECTED: Fetch ALL requests for admin
 const fetchRequests = useCallback(async () => {
  console.log('🔍 fetchRequests called with user:', user?.name);
  
  if (!user) {
    console.log('❌ No user found');
    return;
  }
  
  if (user.role !== 'admin') {
    console.log('⚠️ User is not admin:', user.role);
    return;
  }
  
  setLoading(prev => ({ ...prev, requests: true }));
  
  try {
    console.log('🌐 Admin: Fetching requests from all departments');
    
    // List of all departments in your system
    const departments = ['IAS', 'DG', 'IWIS', 'ISS', 'DPIS'];
    let allRequests = [];
    
    // Fetch requests from each department
    for (const dept of departments) {
      console.log(`📥 Fetching requests for ${dept} department...`);
      
      try {
        const response = await fetch(`${API_BASE_URL}/head/all-requests/${dept}`);
        
        if (!response.ok) {
          console.warn(`⚠️ Could not fetch for ${dept}: ${response.status}`);
          continue; // Skip this department but continue with others
        }
        
        const result = await response.json();
        
        if (result.success && result.data) {
          console.log(`✅ Got ${result.data.length} requests from ${dept}`);
          allRequests = [...allRequests, ...result.data];
        }
      } catch (deptError) {
        console.error(`❌ Error fetching for ${dept}:`, deptError);
        // Continue with next department even if one fails
      }
    }
    
    console.log(`📊 Total requests collected: ${allRequests.length}`);
    
    if (allRequests.length === 0) {
      console.warn('⚠️ No requests found. Trying alternative endpoint...');
      
      // Try the general endpoint one more time
      try {
        const testResponse = await fetch(`${API_BASE_URL}/requests`);
        if (testResponse.ok) {
          const testResult = await testResponse.json();
          if (testResult.success) {
            allRequests = testResult.data || [];
          }
        }
      } catch (fallbackError) {
        console.log('Fallback also failed, showing empty state');
      }
    }
    
    // Remove duplicates (if any)
    const uniqueRequests = Array.from(
      new Map(allRequests.map(req => [req._id, req])).values()
    );
    
    console.log(`✅ Final unique requests: ${uniqueRequests.length}`);
    setRequests(uniqueRequests);
    
    // Calculate stats
    setStats(prev => ({
      ...prev,
      totalRequests: uniqueRequests.length,
      pendingRequests: uniqueRequests.filter(r => r.status === 'pending').length,
      inReviewRequests: uniqueRequests.filter(r => r.status.includes('under-')).length,
      completedRequests: uniqueRequests.filter(r => r.status === 'completed').length,
      rejectedRequests: uniqueRequests.filter(r => r.status === 'rejected').length,
      forwardedRequests: uniqueRequests.filter(r => r.status.includes('forwarded-to-')).length,
      returnedRequests: uniqueRequests.filter(r => r.status === 'returned').length,
      cancelledRequests: uniqueRequests.filter(r => r.status === 'cancelled').length
    }));
    
  } catch (error) {
    console.error('❌ Error in fetchRequests:', error);
    alert(`Failed to fetch requests: ${error.message}\n\nUsing fallback method.`);
    
    // Fallback: Try to get at least some data
    try {
      // Try to get IAS department requests as fallback
      const fallbackResponse = await fetch(`${API_BASE_URL}/head/all-requests/IAS`);
      if (fallbackResponse.ok) {
        const fallbackResult = await fallbackResponse.json();
        if (fallbackResult.success) {
          setRequests(fallbackResult.data || []);
          console.log(`✅ Fallback loaded ${fallbackResult.data?.length || 0} requests from IAS`);
        }
      }
    } catch (fallbackError) {
      console.error('Fallback also failed:', fallbackError);
    }
  } finally {
    setLoading(prev => ({ ...prev, requests: false }));
  }
}, [user, API_BASE_URL]);

  const fetchUsers = useCallback(async () => {
    setLoading(prev => ({ ...prev, users: true }));
    try {
      const response = await fetch(`${API_BASE_URL}/users`);
      const result = await response.json();
      if (result.success) {
        setUsers(result.data);
        
        // Update stats
        setStats(prev => ({
          ...prev,
          totalUsers: result.data.length,
          activeUsers: result.data.filter(u => u.status === 'active').length
        }));
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(prev => ({ ...prev, users: false }));
    }
  }, [API_BASE_URL]);

  // Test backend connection function
  const testBackendConnection = async () => {
    try {
      console.log('🔧 Testing backend connection...');
      
      // Test health endpoint
      const healthResponse = await fetch('http://localhost:5001/health');
      const healthData = await healthResponse.json();
      console.log('✅ Health check:', healthData);
      
      // Test /api/test endpoint
      const testResponse = await fetch(`${API_BASE_URL}/test`);
      const testData = await testResponse.json();
      console.log('✅ API test:', testData);
      
      // Test users endpoint
      const usersResponse = await fetch(`${API_BASE_URL}/users`);
      const usersData = await usersResponse.json();
      console.log('✅ Users test:', usersData.success ? `${usersData.data?.length} users` : 'Failed');
      
      // Test requests endpoint
      const requestsResponse = await fetch(`${API_BASE_URL}/requests`);
      const requestsData = await requestsResponse.json();
      console.log('✅ Requests test:', requestsData.success ? `${requestsData.data?.length} requests` : 'Failed');
      
      alert(`✅ Backend connection successful!\n\n` +
            `Health: ${healthData.status}\n` +
            `Database: ${healthData.database}\n` +
            `Users: ${usersData.data?.length || 0}\n` +
            `Requests: ${requestsData.data?.length || 0}`);
      
    } catch (error) {
      console.error('❌ Backend test failed:', error);
      alert(`❌ Cannot connect to backend!\n\nError: ${error.message}\n\n` +
            `Make sure you have started the backend server:\n` +
            `1. Open terminal\n` +
            `2. Navigate to backend folder\n` +
            `3. Run: node server.js\n` +
            `4. Check if server is running on http://localhost:5001`);
    }
  };

  // User management functions
  const handleAddUser = async () => {
    // Validate passwords match
    if (newUser.password !== newUser.confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newUser.email)) {
      alert('Please enter a valid email address');
      return;
    }

    // Prepare user data
    const userData = {
      name: newUser.name,
      email: newUser.email,
      employeeId: newUser.employeeId,
      department: newUser.department,
      subdepartment: newUser.subdepartment || null,
      role: newUser.role,
      status: newUser.status,
      isSubDeptHead: newUser.isSubDeptHead || false,
      phone: newUser.phone || '',
      password: newUser.password || ''
    };

    // Remove password if it's empty (for updates)
    if (!userData.password) {
      delete userData.password;
    }

    try {
      const method = newUser._id ? 'PUT' : 'POST';
      const url = newUser._id ? 
        `${API_BASE_URL}/users/${newUser._id}` : 
        `${API_BASE_URL}/users`;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData)
      });
      
      const result = await response.json();
      if (result.success) {
        setShowAddUserModal(false);
        resetUserForm();
        fetchUsers();
        alert(result.message || (newUser._id ? 'User updated successfully!' : 'User added successfully!'));
      } else {
        alert(result.message || 'Error saving user');
      }
    } catch (error) {
      console.error('Error saving user:', error);
      alert('Failed to save user. Please try again.');
    }
  };

  const resetUserForm = () => {
    setNewUser({
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      employeeId: '',
      department: '',
      subdepartment: '',
      role: 'requester',
      status: 'active',
      isSubDeptHead: false,
      phone: ''
    });
    setPasswordError('');
    setPasswordStrength('');
  };

  const handleDeleteUser = async (userId) => {
    const userToDelete = users.find(u => u._id === userId);
    if (!userToDelete) return;

    if (window.confirm(`Are you sure you want to delete user "${userToDelete.name}"?\n\nThis action cannot be undone.`)) {
      try {
        const response = await fetch(`${API_BASE_URL}/users/${userId}`, {
          method: 'DELETE'
        });
        
        const result = await response.json();
        if (result.success) {
          fetchUsers();
          alert(result.message || 'User deleted successfully!');
        } else {
          alert(result.message || 'Failed to delete user');
        }
      } catch (error) {
        console.error('Error deleting user:', error);
        alert('Failed to delete user. Please try again.');
      }
    }
  };

  const handleEditUser = (user) => {
    setNewUser({
      _id: user._id,
      name: user.name,
      email: user.email,
      password: '',
      confirmPassword: '',
      employeeId: user.employeeId,
      department: user.department || '',
      subdepartment: user.subdepartment || '',
      role: user.role || 'requester',
      status: user.status || 'active',
      isSubDeptHead: user.isSubDeptHead || false,
      phone: user.phone || ''
    });
    setShowAddUserModal(true);
  };

  // Admin request actions
  const handleRequestAction = async (requestId, action, comment = '', targetSubdepartment = '') => {
    try {
      let endpoint = '';
      let body = {
        adminId: user?._id,
        adminName: user?.name,
        comment: comment || `${action.replace('force-', '')} by admin`
      };
      
      if (targetSubdepartment) {
        body.targetSubdepartment = targetSubdepartment;
      }
      
      // Determine which endpoint to use based on action
      if (action === 'force-complete') {
        endpoint = `${API_BASE_URL}/requests/${requestId}/decide`;
        body = {
          action: 'complete',
          comment: comment || 'Completed by admin',
          decidedBy: {
            id: user?._id || 'admin',
            name: user?.name || 'Admin',
            role: 'admin',
            department: 'Admin',
            subdepartment: 'Admin'
          }
        };
      } else if (action === 'force-reject') {
        endpoint = `${API_BASE_URL}/requests/${requestId}/decide`;
        body = {
          action: 'reject',
          comment: comment || 'Rejected by admin',
          decidedBy: {
            id: user?._id || 'admin',
            name: user?.name || 'Admin',
            role: 'admin',
            department: 'Admin',
            subdepartment: 'Admin'
          }
        };
      } else if (action === 'force-return') {
        endpoint = `${API_BASE_URL}/requests/${requestId}/decide`;
        body = {
          action: 'return',
          comment: comment || 'Returned by admin',
          decidedBy: {
            id: user?._id || 'admin',
            name: user?.name || 'Admin',
            role: 'admin',
            department: 'Admin',
            subdepartment: 'Admin'
          }
        };
      } else if (action === 'forward') {
        endpoint = `${API_BASE_URL}/requests/${requestId}/decide`;
        body = {
          action: 'forward',
          comment: comment || 'Forwarded by admin',
          decidedBy: {
            id: user?._id || 'admin',
            name: user?.name || 'Admin',
            role: 'admin',
            department: 'Admin',
            subdepartment: 'Admin'
          },
          targetSubdepartment: targetSubdepartment
        };
      } else {
        // Fallback to regular endpoint
        endpoint = `${API_BASE_URL}/requests/${requestId}/decide`;
        body = {
          action: action === 'complete' ? 'complete' : action,
          comment: comment || `${action} by admin`,
          decidedBy: {
            id: user?._id || 'admin',
            name: user?.name || 'Admin',
            role: 'admin',
            department: 'Admin',
            subdepartment: 'Admin'
          },
          targetSubdepartment: targetSubdepartment || undefined
        };
      }
      
      console.log(`👑 Admin performing ${action} on request ${requestId}`);
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body)
      });

      const result = await response.json();
      if (result.success) {
        const actionText = action.replace('force-', '');
        alert(`Request ${actionText} successfully!`);
        fetchRequests(); // Refresh the requests list
        if (showRequestDetails) {
          setShowRequestDetails(false);
          setSelectedRequest(null);
        }
      } else {
        alert(result.message || `Failed to ${action} request`);
      }
    } catch (error) {
      console.error(`Error ${action} request:`, error);
      alert(`Failed to ${action} request`);
    }
  };

  // Bulk actions for multiple requests
  const handleBulkAction = async () => {
    if (selectedRequests.length === 0) {
      alert('Please select at least one request');
      return;
    }
    
    if (!bulkAction) {
      alert('Please select an action to perform');
      return;
    }
    
    let comment = '';
    if (bulkAction === 'force-return' || bulkAction === 'force-reject') {
      comment = prompt(`Enter reason for bulk ${bulkAction.replace('force-', '')}:`);
      if (!comment) {
        alert('Action cancelled');
        return;
      }
    }
    
    if (window.confirm(`Are you sure you want to ${bulkAction.replace('force-', '')} ${selectedRequests.length} selected requests?`)) {
      try {
        // Process each request individually
        for (const requestId of selectedRequests) {
          await handleRequestAction(requestId, bulkAction, comment, '');
        }
        
        alert(`Bulk ${bulkAction.replace('force-', '')} completed for ${selectedRequests.length} requests`);
        setSelectedRequests([]);
        setBulkAction('');
      } catch (error) {
        console.error('Error performing bulk action:', error);
        alert('Failed to perform bulk action');
      }
    }
  };

  const handleSelectRequest = (requestId) => {
    setSelectedRequests(prev => {
      if (prev.includes(requestId)) {
        return prev.filter(id => id !== requestId);
      } else {
        return [...prev, requestId];
      }
    });
  };

  const handleSelectAllRequests = () => {
    if (selectedRequests.length === filteredRequests.length) {
      setSelectedRequests([]);
    } else {
      setSelectedRequests(filteredRequests.map(r => r._id));
    }
  };

  const handleViewRequest = (request) => {
    setSelectedRequest(request);
    setShowRequestDetails(true);
  };
const handleViewForm = (request) => {
  console.log('🔍 Viewing form:', request.formName, 'ID:', request._id);
  setSelectedFormRequest(request);
  setShowFormViewer(true);
  
  // Close other modals if open
  setShowRequestDetails(false);
  setSelectedRequest(null);
};
  const exportRequestsToCSV = () => {
    const csvHeaders = [
      'ID', 'Form Name', 'Form Type', 'Requester', 'Email', 'Department', 
      'Sub-department', 'Status', 'Priority', 'Created Date', 'Last Updated'
    ];
    
    const csvData = filteredRequests.map(req => [
      req._id,
      req.formName,
      req.formType || 'N/A',
      req.requesterName,
      req.requesterEmail,
      req.requesterDepartment,
      req.requesterSubdepartment,
      req.status,
      req.priority,
      new Date(req.createdAt).toLocaleDateString(),
      new Date(req.updatedAt).toLocaleDateString()
    ]);

    const csvContent = [
      csvHeaders.join(','),
      ...csvData.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `admin_requests_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Add user export function
  const exportUsersToCSV = () => {
    const csvHeaders = [
      'Employee ID', 'Name', 'Email', 'Department', 'Subdepartment', 
      'Role', 'Status', 'Phone', 'Is Sub-dept Head'
    ];
    
    const csvData = filteredUsers.map(user => [
      user.employeeId,
      user.name,
      user.email,
      user.department || 'N/A',
      user.subdepartment || 'N/A',
      user.role,
      user.status,
      user.phone || 'N/A',
      user.isSubDeptHead ? 'Yes' : 'No'
    ]);

    const csvContent = [
      csvHeaders.join(','),
      ...csvData.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `admin_users_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const showAnalytics = () => {
    alert('Analytics feature coming soon!');
  };

  const showDateRangeReport = () => {
    alert('Date range report feature coming soon!');
  };

  // Filter functions
  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      // Role filter
      if (userFilters.role !== 'all' && user.role !== userFilters.role) {
        return false;
      }
      
      // Department filter
      if (userFilters.department !== 'all' && user.department !== userFilters.department) {
        return false;
      }
      
      // Status filter
      if (userFilters.status !== 'all' && user.status !== userFilters.status) {
        return false;
      }
      
      // Search filter
      if (userFilters.search) {
        const searchLower = userFilters.search.toLowerCase();
        return (
          user.name.toLowerCase().includes(searchLower) ||
          user.email.toLowerCase().includes(searchLower) ||
          user.employeeId.toLowerCase().includes(searchLower) ||
          (user.department && user.department.toLowerCase().includes(searchLower)) ||
          (user.subdepartment && user.subdepartment.toLowerCase().includes(searchLower))
        );
      }
      
      return true;
    });
  }, [users, userFilters]);

  const filteredRequests = useMemo(() => {
    return requests.filter(request => {
      // Status filter
      if (requestFilters.status !== 'all') {
        if (requestFilters.status === 'under-review') {
          if (!request.status.includes('under-')) return false;
        } else if (requestFilters.status === 'forwarded') {
          if (!request.status.includes('forwarded-to-')) return false;
        } else if (request.status !== requestFilters.status) {
          return false;
        }
      }

      // Department filter
      if (requestFilters.department !== 'all' && request.requesterDepartment !== requestFilters.department) {
        return false;
      }

      // Priority filter
      if (requestFilters.priority !== 'all' && request.priority !== requestFilters.priority) {
        return false;
      }

      // Search filter
      if (requestFilters.search) {
        const searchLower = requestFilters.search.toLowerCase();
        return (
          request.formName.toLowerCase().includes(searchLower) ||
          request.requesterName.toLowerCase().includes(searchLower) ||
          request.requesterEmail.toLowerCase().includes(searchLower) ||
          request.requesterSubdepartment.toLowerCase().includes(searchLower)
        );
      }

      return true;
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [requests, requestFilters]);

  // Load data when tab changes
  useEffect(() => {
    console.log('🔄 AdminDashboard useEffect triggered');
    console.log('Active tab:', activeTab);
    console.log('User role:', user?.role);
    
    if (!user) {
      console.log('❌ No user, skipping fetch');
      return;
    }
    
    // Load data based on tab
    if (activeTab === 'dashboard' || activeTab === 'all-requests' || activeTab === 'pending-approval' || activeTab === 'report') {
      console.log('📥 Fetching requests...');
      fetchRequests();
    }
    
    if (activeTab === 'dashboard' || activeTab === 'users' || activeTab === 'report') {
      console.log('👥 Fetching users...');
      fetchUsers();
    }
  }, [activeTab, user, fetchRequests, fetchUsers]);

  // ✅ CORRECTED: Tab rendering with proper tab names including 'report'
  const renderContent = () => {
    console.log('Rendering content for tab:', activeTab);
    
    // Normalize tab name
    const normalizedTab = activeTab?.trim().toLowerCase();
    console.log('Normalized tab:', normalizedTab);
    
    if (normalizedTab === 'dashboard') {
      return (
        <div className="dashboard-content">
          <div className="dashboard-header">
            <h2>📊 Admin Dashboard</h2>
            <div className="header-actions">
              <button 
                className="insa-btn warning"
                onClick={testBackendConnection}
              >
                🔧 Test Backend
              </button>
              
              <button 
                className="insa-btn primary"
                onClick={() => {
                  resetUserForm();
                  setShowAddUserModal(true);
                }}
              >
                👥 Add User
              </button>
            </div>
          </div>
          
          
          <div className="stats-grid">
            <div className="insa-card stat-card">
              <div className="stat-icon">👥</div>
              <div className="stat-content">
                <h3>Total Users</h3>
                <p className="stat-number">{stats.totalUsers}</p>
                <p className="stat-detail">{stats.activeUsers} active</p>
              </div>
            </div>
            
            <div className="insa-card stat-card">
              <div className="stat-icon">📋</div>
              <div className="stat-content">
                <h3>Total Requests</h3>
                <p className="stat-number">{stats.totalRequests}</p>
                <p className="stat-detail">{stats.pendingRequests} pending</p>
              </div>
            </div>
            
            <div className="insa-card stat-card">
              <div className="stat-icon">✅</div>
              <div className="stat-content">
                <h3>Completed</h3>
                <p className="stat-number">{stats.completedRequests}</p>
                <p className="stat-detail">
                  {stats.totalRequests > 0 
                    ? Math.round((stats.completedRequests / stats.totalRequests) * 100) 
                    : 0}% completion rate
                </p>
              </div>
            </div>
            
            <div className="insa-card stat-card">
              <div className="stat-icon">⏳</div>
              <div className="stat-content">
                <h3>In Review</h3>
                <p className="stat-number">{stats.inReviewRequests}</p>
                <p className="stat-detail">Under review</p>
              </div>
            </div>
          </div>
          
          <div className="dashboard-grid">
            <div className="insa-card recent-section">
              <h3>📋 Recent Requests ({Math.min(5, requests.length)} of {requests.length})</h3>
              {loading.requests ? (
                <div className="loading">Loading requests...</div>
              ) : requests.length === 0 ? (
                <div className="empty-state">
                  <p>No requests found</p>
                </div>
              ) : (
                <div className="recent-requests">
                  {requests.slice(0, 5).map(request => (
                    <div key={request._id} className="recent-item">
                      <div className="item-main">
                        <div className="item-title">{request.formName}</div>
                        <div className="item-subtitle">
                          {request.requesterName} • {request.requesterDepartment}/{request.requesterSubdepartment}
                        </div>
                      </div>
                      <div className="item-actions">
                        {getRequestStatusBadge(request.status)}
                        <button 
                          className="btn-sm"
                          onClick={() => handleViewRequest(request)}
                        >
                          View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
            </div>
            
            <div className="insa-card recent-section">
              <h3>👥 Recent Users ({Math.min(5, users.length)} of {users.length})</h3>
              {loading.users ? (
                <div className="loading">Loading users...</div>
              ) : users.length === 0 ? (
                <div className="empty-state">
                  <p>No users found</p>
                </div>
              ) : (
                <div className="recent-users">
                  {users.slice(0, 5).map(user => (
                    <div key={user._id} className="recent-item">
                      <div className="item-main">
                        <div className="item-title">{user.name}</div>
                        <div className="item-subtitle">
                          {user.email} • {getRoleBadge(user.role)}
                        </div>
                      </div>
                      <div className="item-actions">
                        {getStatusBadge(user.status)}
                        <button 
                          className="btn-sm"
                          onClick={() => handleEditUser(user)}
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            
            </div>
          </div>
        </div>
      );
    } 
    else if (normalizedTab === 'all-requests') {
      return (
        <div className="dashboard-content">
          <div className="section-header">
            <h2>📋 Request Management ({requests.length} requests from ALL departments)</h2>
            <div className="header-actions">
              <button 
                className="insa-btn secondary"
                onClick={fetchRequests}
                disabled={loading.requests}
              >
                {loading.requests ? 'Loading...' : '🔄 '}
              </button>
              <button 
                className="insa-btn primary"
                onClick={exportRequestsToCSV}
                disabled={requests.length === 0}
              >
                📊 Export All to CSV
              </button>
            </div>
          </div>
          
          <div className="insa-card">
            
            
            {/* Bulk Actions */}
            {selectedRequests.length > 0 && (
              <div className="bulk-actions-bar">
                <div className="bulk-info">
                  <strong>{selectedRequests.length} requests selected</strong>
                </div>
                <div className="bulk-controls">
                  <select 
                    value={bulkAction}
                    onChange={(e) => setBulkAction(e.target.value)}
                    className="bulk-action-select"
                  >
                    <option value="">Bulk Action...</option>
                    <option value="force-complete">Force Complete</option>
                    <option value="force-reject">Force Reject</option>
                    <option value="force-return">Force Return</option>
                  </select>
                  <button 
                    className="insa-btn danger"
                    onClick={handleBulkAction}
                    disabled={!bulkAction}
                  >
                    Apply to Selected
                  </button>
                  <button 
                    className="insa-btn secondary"
                    onClick={() => setSelectedRequests([])}
                  >
                    Clear Selection
                  </button>
                </div>
              </div>
            )}
            
            <div className="filter-controls">
              <div className="filter-group">
                <select
                  value={requestFilters.status}
                  onChange={(e) => setRequestFilters(prev => ({ ...prev, status: e.target.value }))}
                  className="filter-select"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="under-review">Under Review</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                  <option value="returned">Returned</option>
                  <option value="forwarded">Forwarded</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                
                <select
                  value={requestFilters.department}
                  onChange={(e) => setRequestFilters(prev => ({ ...prev, department: e.target.value }))}
                  className="filter-select"
                >
                  <option value="all">All Departments</option>
                  {Object.keys(departmentStructure).map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
                
                <select
                  value={requestFilters.priority}
                  onChange={(e) => setRequestFilters(prev => ({ ...prev, priority: e.target.value }))}
                  className="filter-select"
                >
                  <option value="all">All Priorities</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              
              <div className="search-group">
                <input
                  type="text"
                  placeholder="Search requests..."
                  value={requestFilters.search}
                  onChange={(e) => setRequestFilters(prev => ({ ...prev, search: e.target.value }))}
                  className="search-input"
                />
              </div>
            </div>
            
            {loading.requests ? (
              <div className="loading">Loading all requests...</div>
            ) : requests.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📋</div>
                <h3>No requests found</h3>
                <p>Submit a request or check back later</p>
              </div>
            ) : (
              <div className="requests-table">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '30px' }}>
                        <input
                          type="checkbox"
                          checked={selectedRequests.length === filteredRequests.length && filteredRequests.length > 0}
                          onChange={handleSelectAllRequests}
                          disabled={filteredRequests.length === 0}
                        />
                      </th>
                      <th>Form</th>
                      <th>Requester</th>
                      <th>Department/Sub-dept</th>
                      <th>Status</th>
                      <th>Priority</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRequests.map(request => (
                      <tr key={request._id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedRequests.includes(request._id)}
                            onChange={() => handleSelectRequest(request._id)}
                          />
                        </td>
                        <td>
                          <div className="request-title-cell">
                            <div className="request-icon">📋</div>
                            <div className="request-title">
                              <strong>{request.formName}</strong>
                              <small>{request.formType || 'N/A'}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="requester-cell">
                            <strong>{request.requesterName}</strong>
                            <small>{request.requesterEmail}</small>
                          </div>
                        </td>
                        <td>
                          <div className="department-cell">
                            <strong>{request.requesterDepartment}</strong>
                            <div className="subdepartment">
                              <small>{request.requesterSubdepartment}</small>
                              {request.currentSubdepartment && 
                               request.currentSubdepartment !== request.requesterSubdepartment && (
                                <span className="current-subdept">
                                  → Currently in: {request.currentSubdepartment}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>{getRequestStatusBadge(request.status)}</td>
                        <td>{getPriorityBadge(request.priority)}</td>
                        <td>{new Date(request.createdAt).toLocaleDateString()}</td>
                        <td>
                          <div className="request-actions">
 
    <button 
      className="btn-sm primary"
      onClick={() => handleViewForm(request)}
      title="View Form Data"
    >
      📄 View Form
    </button>

  </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            
            {/* Show message if filters are active and no results */}
            {filteredRequests.length === 0 && requests.length > 0 && (
              <div className="no-results">
                <p>No requests match your filters. Try changing filter criteria.</p>
                <button 
                  className="btn-link"
                  onClick={() => setRequestFilters({
                    status: 'all',
                    department: 'all',
                    subdepartment: 'all',
                    priority: 'all',
                    search: ''
                  })}
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }
    else if (normalizedTab === 'pending-approval') {
      return (
        <div className="dashboard-content">
          <div className="section-header">
            <h2>⏳ Pending Approval Requests ({requests.filter(r => r.status === 'pending').length})</h2>
            <div className="header-actions">
              <button 
                className="insa-btn secondary"
                onClick={fetchRequests}
                disabled={loading.requests}
              >
                {loading.requests ? 'Loading...' : '🔄 '}
              </button>
            </div>
          </div>
          
          <div className="insa-card">
            
            
            {loading.requests ? (
              <div className="loading">Loading pending requests...</div>
            ) : (
              <div className="requests-table">
                <table>
                  <thead>
                    <tr>
                      <th>Form</th>
                      <th>Requester</th>
                      <th>Department/Sub-dept</th>
                      <th>Priority</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests
                      .filter(request => request.status === 'pending')
                      .map(request => (
                        <tr key={request._id}>
                          <td>
                            <div className="request-title-cell">
                              <div className="request-icon">📋</div>
                              <div className="request-title">
                                <strong>{request.formName}</strong>
                                <small>{request.formType || 'N/A'}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="requester-cell">
                              <strong>{request.requesterName}</strong>
                              <small>{request.requesterEmail}</small>
                            </div>
                          </td>
                          <td>
                            <div className="department-cell">
                              <strong>{request.requesterDepartment}</strong>
                              <div className="subdepartment">
                                <small>{request.requesterSubdepartment}</small>
                              </div>
                            </div>
                          </td>
                          <td>{getPriorityBadge(request.priority)}</td>
                          <td>{new Date(request.createdAt).toLocaleDateString()}</td>
                          <td>
                            <div className="request-actions">
 
    <button 
      className="btn-sm primary"
      onClick={() => handleViewForm(request)}
      title="View Form Data"
    >
      📄 View Form
    </button>
 
  </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
            
            {requests.filter(r => r.status === 'pending').length === 0 && (
              <div className="empty-state">
                <div className="empty-icon">✅</div>
                <h3>No pending requests</h3>
                <p>All requests have been processed</p>
              </div>
            )}
          </div>
        </div>
      );
    }
    else if (normalizedTab === 'users') {
      return (
        <div className="dashboard-content">
          <div className="section-header">
            <h2>👥 User Management ({users.length} users)</h2>
            <div className="header-actions">
              <button 
                className="insa-btn primary"
                onClick={() => {
                  resetUserForm();
                  setShowAddUserModal(true);
                }}
              >
                👥 Add New User
              </button>
            </div>
          </div>
          
          <div className="insa-card">
            <div className="filter-controls">
              <div className="filter-group">
                <select
                  value={userFilters.role}
                  onChange={(e) => setUserFilters(prev => ({ ...prev, role: e.target.value }))}
                  className="filter-select"
                >
                  <option value="all">All Roles</option>
                  <option value="admin">Admin</option>
                  <option value="head">Head</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="approver">Approver</option>
                  <option value="requester">Requester</option>
                </select>
                
                <select
                  value={userFilters.department}
                  onChange={(e) => setUserFilters(prev => ({ ...prev, department: e.target.value }))}
                  className="filter-select"
                >
                  <option value="all">All Departments</option>
                  {Object.keys(departmentStructure).map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
                
                <select
                  value={userFilters.status}
                  onChange={(e) => setUserFilters(prev => ({ ...prev, status: e.target.value }))}
                  className="filter-select"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="pending">Pending</option>
                  <option value="on-leave">On Leave</option>
                </select>
              </div>
              
              <div className="search-group">
                <input
                  type="text"
                  placeholder="Search users..."
                  value={userFilters.search}
                  onChange={(e) => setUserFilters(prev => ({ ...prev, search: e.target.value }))}
                  className="search-input"
                />
              </div>
            </div>
            
            {loading.users ? (
              <div className="loading">Loading users...</div>
            ) : filteredUsers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">👥</div>
                <h3>No users found</h3>
                <p>Add your first user to get started</p>
              </div>
            ) : (
              <div className="users-table">
                <table>
                  <thead>
                    <tr>
                      <th>Employee ID</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Department</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(user => (
                      <tr key={user._id}>
                        <td>{user.employeeId}</td>
                        <td>
                          <div className="user-name-cell">
                            <strong>{user.name}</strong>
                            {user.subdepartment === 'HEAD' && (
                              <span className="head-badge" title="Department Head">👑</span>
                            )}
                            {user.isSubDeptHead && (
                              <span className="subdept-head-badge" title="Sub-department Head">⭐</span>
                            )}
                          </div>
                        </td>
                        <td>{user.email}</td>
                        <td>
                          {user.department || 'Not assigned'}
                          {user.subdepartment && user.subdepartment !== 'HEAD' && (
                            <div><small>{user.subdepartment}</small></div>
                          )}
                        </td>
                        <td>{getRoleBadge(user.role)}</td>
                        <td>{getStatusBadge(user.status)}</td>
                        <td>
  <div className="action-buttons">
    <button 
      className="insa-btn primary btn-sm"
      onClick={() => handleEditUser(user)}
    >
      Edit
    </button>
    <button 
      className="insa-btn danger btn-sm"
      onClick={() => handleDeleteUser(user._id)}
    >
      Delete
    </button>
  </div>
</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      );
    }
    else if (normalizedTab === 'report') {
      return (
        <div className="dashboard-content">
          <div className="section-header">
            <h2>📊 Reports</h2>
          </div>
          
          <div className="insa-card">
            
            
            <div className="reports-grid">
              <div className="report-card">
                <div className="report-icon">📋</div>
                <h3>Requests Report</h3>
                <p>Generate detailed reports of all requests</p>
                <button 
                  className="insa-btn primary"
                  onClick={() => exportRequestsToCSV()}
                  disabled={requests.length === 0}
                >
                  Export to CSV
                </button>
              </div>
              
              <div className="report-card">
                <div className="report-icon">👥</div>
                <h3>Users Report</h3>
                <p>Export user data and statistics</p>
                <button 
                  className="insa-btn primary"
                  onClick={exportUsersToCSV}
                  disabled={users.length === 0}
                >
                  Export Users
                </button>
              </div>
              
              <div className="report-card">
                <div className="report-icon">📈</div>
                <h3>Analytics</h3>
                <p>View request statistics and trends</p>
                <button 
                  className="insa-btn primary"
                  onClick={showAnalytics}
                >
                  View Analytics
                </button>
              </div>
              
              <div className="report-card">
                <div className="report-icon">📅</div>
                <h3>Date Range Report</h3>
                <p>Generate reports by date range</p>
                <button 
                  className="insa-btn primary"
                  onClick={showDateRangeReport}
                >
                  Select Dates
                </button>
              </div>
            </div>
            
            <div className="reports-summary">
              <h3>📊 Quick Statistics</h3>
              <div className="stats-row">
                <div className="stat-item">
                  <span className="stat-label">Total Users:</span>
                  <span className="stat-value">{stats.totalUsers}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Active Users:</span>
                  <span className="stat-value">{stats.activeUsers}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Total Requests:</span>
                  <span className="stat-value">{stats.totalRequests}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Completed:</span>
                  <span className="stat-value">{stats.completedRequests}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }
    else {
      // Default case - only show when tab is not recognized
      console.log('Unknown tab:', activeTab);
      return (
        <div className="dashboard-content">
          <h2>Welcome to Admin Portal</h2>
          <div className="insa-card">
            <p>Current tab: <strong>"{activeTab}"</strong> is not recognized.</p>
            <p>Available tabs: dashboard, all-requests, pending-approval, users, report</p>
          
            <button 
              className="insa-btn primary"
              onClick={() => fetchRequests()}
            >
              Test Fetch Requests
            </button>
          </div>
        </div>
      );
    }
  };

 return (
  <div className="admin-dashboard">
    <AddUserModal
      show={showAddUserModal}
      onClose={() => {
        setShowAddUserModal(false);
        resetUserForm();
      }}
      newUser={newUser}
      setNewUser={setNewUser}
      availableSubdepartments={newUser.department ? departmentStructure[newUser.department] || [] : []}
      departmentStructure={departmentStructure}
      passwordError={passwordError}
      setPasswordError={setPasswordError}
      passwordStrength={passwordStrength}
      setPasswordStrength={setPasswordStrength}
      handleAddUser={handleAddUser}
      API_BASE_URL={API_BASE_URL}
    />
    
    <RequestDetailsModal
      show={showRequestDetails}
      onClose={() => {
        setShowRequestDetails(false);
        setSelectedRequest(null);
      }}
      request={selectedRequest}
      handleRequestAction={handleRequestAction}
      departmentStructure={departmentStructure}
      user={user}
    />
    
    {/* Add FormViewerModal here */}
    <FormViewerModal
      show={showFormViewer}
      onClose={() => {
        setShowFormViewer(false);
        setSelectedFormRequest(null);
      }}
      request={selectedFormRequest}
      user={user}
      API_BASE_URL={API_BASE_URL}
    />
    
    {renderContent()}
  </div>
);
};

export default AdminDashboard;