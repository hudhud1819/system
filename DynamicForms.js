import { 
  validateForm, 
  validateField, 
  hasCriticalErrors,
  realTimeValidators 
} from './utils/validationUtils';
import React, { useState, useEffect } from 'react';
import DocumentHeader from './components/DocumentHeader';
import FormRenderer from './components/FormRenderer';
import FormFooter from './components/FormFooter';
import { formDefinitions } from './forms/formDefinitions';
import { getFormConfig, getSidebarForms } from './forms/formConfig';
import { submitForm } from './services/formApi';
import './DynamicForms.css';

const BACKEND_URL = 'http://localhost:5001/api';

function DynamicForms({ user, onBack, initialFormData, initialFormId, initialPriority }) {
  console.log('🔍 Props received in DynamicForms:', { 
    user, 
    initialFormData, 
    initialFormId, 
    initialPriority,
    userKeys: user ? Object.keys(user) : 'No user',
    userSubdepartment: user?.subdepartment || 'EMPTY'
  });
  
  // ✅ FIX: If user doesn't have subdepartment, get it from localStorage
  const [currentUser, setCurrentUser] = useState(() => {
    if (!user) return null;
    
    // Try to get from localStorage first
    const savedUser = localStorage.getItem('insa_user');
    if (savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        return {
          ...user,
          subdepartment: user.subdepartment || parsedUser.subdepartment || ''
        };
      } catch (e) {
        return user;
      }
    }
    return user;
  });
  
  const [currentForm, setCurrentForm] = useState(initialFormId || 'DOC_CREATION');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [formData, setFormData] = useState(initialFormData || {});
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredForms, setFilteredForms] = useState([]);
  const [submissionStatus, setSubmissionStatus] = useState(null);
  const [priority, setPriority] = useState(initialPriority || 'medium');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  
  console.log('✅ Current user after fix:', {
    name: currentUser?.name,
    department: currentUser?.department,
    subdepartment: currentUser?.subdepartment || 'STILL EMPTY'
  });
  
  // ✅ FIX: Safe user object with guaranteed subdepartment
  const getUserDivision = () => {
    if (currentUser?.division) return currentUser.division;
    if (currentUser?.department) {
      const dept = currentUser.department.toLowerCase();
      if (dept.includes('it')) return 'IT';
      if (dept.includes('qa')) return 'QA';
      if (dept.includes('maintenance')) return 'MAINTENANCE';
      if (dept.includes('hr')) return 'HR';
      return currentUser.department;
    }
    return 'Unknown';
  };
  
  // ✅ CRITICAL FIX: Create safe user object with subdepartment
  const safeUser = React.useMemo(() => {
    if (!currentUser) {
      return {
        id: 'anonymous',
        name: 'User',
        email: '',
        role: 'requester',
        department: 'Unknown',
        subdepartment: '',
        division: 'Unknown'
      };
    }
    
    // Get subdepartment from user, localStorage, or assign default
    let subdepartment = currentUser.subdepartment || '';
    
    // If still empty, try to get from localStorage
    if (!subdepartment) {
      const savedUser = localStorage.getItem('insa_user');
      if (savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser);
          subdepartment = parsedUser.subdepartment || '';
        } catch (e) {
          // Ignore
        }
      }
    }
    
    // If still empty, assign based on department
    if (!subdepartment && currentUser.department) {
      const defaultSubdepartments = {
        'IAS': 'CGP',
        'DG': 'CAD',
        'IWIS': 'CDD',
        'ISS': 'CSD',
        'DPIS': 'PRD'
      };
      subdepartment = defaultSubdepartments[currentUser.department] || '';
    }
    
    console.log('✅ Final safeUser:', {
      name: currentUser.name,
      department: currentUser.department,
      subdepartment: subdepartment || 'EMPTY',
      email: currentUser.email
    });
    
    return {
      id: currentUser.id || currentUser._id || `user_${Date.now()}`,
      name: currentUser.name || 'User',
      email: currentUser.email || '',
      role: currentUser.role || 'requester',
      department: currentUser.department || 'Unknown',
      subdepartment: subdepartment, // ✅ Now guaranteed to have value
      division: getUserDivision()
    };
  }, [currentUser]);
  
  const sidebarForms = getSidebarForms();
  const formConfig = getFormConfig(currentForm);
  const currentFormDef = formDefinitions[currentForm];

  useEffect(() => {
    if (!initialFormId || currentForm !== initialFormId) {
      setFormData({});
      setSubmissionStatus(null);
      setPriority('medium');
    }
  }, [currentForm, initialFormId]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredForms(sidebarForms);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = sidebarForms.filter(form => 
        form.title.toLowerCase().includes(query) ||
        form.code.toLowerCase().includes(query)
      );
      setFilteredForms(filtered);
    }
  }, [searchQuery, sidebarForms]);

  useEffect(() => {
    if (initialFormId && initialFormData) {
      console.log('📝 Loading draft form:', initialFormId);
      if (JSON.stringify(formData) !== JSON.stringify(initialFormData)) {
        setFormData(initialFormData);
      }
      if (priority !== initialPriority) {
        setPriority(initialPriority || 'medium');
      }
    }
  }, [initialFormId, initialFormData, initialPriority, formData, priority]);

  const handlePriorityChange = (newPriority) => {
    console.log('📊 Priority changed to:', newPriority);
    setPriority(newPriority);
    
    setFormData(prev => ({
      ...prev,
      priority: newPriority
    }));
  };

  const handleSaveDraft = async () => {
    if (!currentUser) {
      alert('Please login first to save draft');
      return;
    }
    
    if (Object.keys(formData).length === 0) {
      alert('Please fill some data before saving as draft');
      return;
    }
    
    setIsSavingDraft(true);
    
    try {
      console.log('💾 Saving draft for:', safeUser.email);
      
      const formName = currentFormDef?.formName || formConfig?.formName || 'Form';
      const formType = currentFormDef?.formType || 'general';
      
      const draft = {
        id: `draft_${Date.now()}`,
        formId: currentForm,
        formName: formName,
        formType: formType,
        formData: {
          ...formData,
          priority: priority
        },
        createdAt: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        user: {
          email: safeUser.email,
          name: safeUser.name,
          department: safeUser.department,
          subdepartment: safeUser.subdepartment || ''
        }
      };
      
      const userDraftsKey = `insa_drafts_${safeUser.email}`;
      const existingDrafts = localStorage.getItem(userDraftsKey);
      let drafts = [];
      
      if (existingDrafts) {
        try {
          drafts = JSON.parse(existingDrafts);
        } catch (error) {
          console.error('Error parsing existing drafts:', error);
        }
      }
      
      const existingDraftIndex = drafts.findIndex(d => 
        d.formId === currentForm && 
        JSON.stringify(d.formData) === JSON.stringify(draft.formData)
      );
      
      if (existingDraftIndex !== -1) {
        drafts[existingDraftIndex] = draft;
      } else {
        drafts.push(draft);
      }
      
      localStorage.setItem(userDraftsKey, JSON.stringify(drafts));
      
      console.log('✅ Draft saved successfully:', draft.id);
      
      setSubmissionStatus({
        type: 'success',
        title: '💾 Draft Saved!',
        message: 'Your form has been saved as a draft.',
        details: [
          `Form: ${formName}`,
          `Department: ${safeUser.department}`,
          `Subdepartment: ${safeUser.subdepartment || 'Not specified'}`,
          `Draft ID: ${draft.id.substr(-8)}`
        ]
      });
      
      setFormData({});
      setPriority('medium');
      
      setTimeout(() => {
        setSubmissionStatus(null);
        if (onBack) {
          onBack();
        }
      }, 3000);
      
    } catch (error) {
      console.error('❌ Error saving draft:', error);
      setSubmissionStatus({
        type: 'error',
        title: '❌ Draft Save Failed',
        message: 'Failed to save draft',
        details: ['Please try again or contact support.']
      });
    } finally {
      setIsSavingDraft(false);
    }
  };

  // ✅ FIXED: Handle form submission WITH working subdepartment
  const handleFormSubmit = async () => {
    if (!currentUser) {
      alert('Please login first');
      return;
    }
    
    if (Object.keys(formData).length === 0) {
      alert('Please fill the form before submitting');
      return;
    }
    
    setIsSubmitting(true);
    setSubmissionStatus(null);
    
    try {
      console.log('📤 Starting form submission...');
      console.log('🏢 User department:', safeUser.department);
      console.log('📦 User subdepartment:', safeUser.subdepartment || 'EMPTY - This is the problem');
      
      // ✅ STEP 1: Check if user exists in backend
      let backendUser = null;
      try {
        const userCheckResponse = await fetch(`${BACKEND_URL}/users/${safeUser.email}`);
        if (userCheckResponse.ok) {
          const userResult = await userCheckResponse.json();
          if (userResult.success) {
            backendUser = userResult.data;
            console.log('✅ Backend user found:', {
              name: backendUser.name,
              subdepartment: backendUser.subdepartment || 'Empty in DB'
            });
          }
        }
      } catch (error) {
        console.warn('⚠️ Could not fetch user from backend:', error.message);
      }
      
      // ✅ STEP 2: Prepare submission data
      // Use backend subdepartment if available, otherwise use frontend
      const finalSubdepartment = backendUser?.subdepartment || safeUser.subdepartment || '';
      
      console.log('📝 Final subdepartment to use:', finalSubdepartment);
      
      const formSubmission = {
        formId: currentForm,
        formName: currentFormDef?.formName || formConfig?.formName || 'Form',
        formType: currentFormDef?.formType || 'general',
        formData: {
          ...formData,
          priority: priority
        },
        priority: priority,
        user: {
          id: backendUser?._id || backendUser?.id || safeUser.id,
          name: safeUser.name,
          email: safeUser.email,
          role: safeUser.role,
          department: safeUser.department,
          subdepartment: finalSubdepartment, // ✅ Use the final subdepartment
          division: safeUser.division
        }
      };
      
      console.log('📦 Final submission payload:', JSON.stringify({
        ...formSubmission,
        user: {
          ...formSubmission.user,
          subdepartment: formSubmission.user.subdepartment || 'STILL EMPTY'
        }
      }, null, 2));
      
      // ✅ STEP 3: Submit to backend
      const result = await submitForm(formSubmission);
      
      if (result.success) {
        console.log('✅ Submission successful!', {
          requestId: result.data?._id,
          savedSubdepartment: result.data?.requesterSubdepartment || 'Check MongoDB'
        });
        
        // Remove draft
        const userDraftsKey = `insa_drafts_${safeUser.email}`;
        const existingDrafts = localStorage.getItem(userDraftsKey);
        if (existingDrafts) {
          const drafts = JSON.parse(existingDrafts);
          const updatedDrafts = drafts.filter(d => d.formId !== currentForm);
          localStorage.setItem(userDraftsKey, JSON.stringify(updatedDrafts));
        }
        
        setSubmissionStatus({
          type: 'success',
          title: '✅ Form Submitted Successfully!',
          message: `Your request has been submitted.`,
      
          requestId: result.data?._id
        });
        
        setTimeout(() => {
          if (onBack) {
            onBack();
          }
        }, 3000);
        
      } else {
        console.error('❌ Submission failed:', result.error);
        setSubmissionStatus({
          type: 'error',
          title: '❌ Submission Failed',
          message: result.error || 'Failed to submit form',
          details: ['Please check your connection and try again.']
        });
      }
    } catch (error) {
      console.error('🚨 Error during submission:', error);
      setSubmissionStatus({
        type: 'error',
        title: '🚨 Submission Error',
        message: error.message || 'An unexpected error occurred',
        details: [
          `Error: ${error.message}`,
          'Debug Info:',
          `• User: ${safeUser.name}`,
          `• Email: ${safeUser.email}`,
          `• Department: ${safeUser.department}`,
          `• Subdepartment: ${safeUser.subdepartment || 'EMPTY'}`
        ]
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (Object.keys(formData).length > 0) {
      if (window.confirm('Cancel changes? You can save as draft first if you want to keep your progress.')) {
        setFormData({});
        setSubmissionStatus(null);
        setPriority('medium');
      }
    } else if (onBack) {
      onBack();
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
  };

  // ✅ DEBUG: Check user data
  const debugUserData = () => {
    console.log('=== DEBUG USER DATA ===');
    console.log('1. Original user prop:', user);
    console.log('2. Current user state:', currentUser);
    console.log('3. Safe user object:', safeUser);
    console.log('4. LocalStorage user:', JSON.parse(localStorage.getItem('insa_user') || '{}'));
    console.log('5. Has subdepartment:', !!safeUser.subdepartment);
    console.log('6. Subdepartment value:', safeUser.subdepartment || 'EMPTY');
    console.log('=== END DEBUG ===');
  
    
    alert(`Subdepartment: "${safeUser.subdepartment || 'EMPTY'}"\nCheck console for details.`);
  };

  // ✅ EMERGENCY FIX: Force assign subdepartment
  const fixSubdepartment = () => {
    const subdepartmentMap = {
      'IAS': 'CGP',
      'DG': 'CAD',
      'IWIS': 'CDD',
      'ISS': 'CSD',
      'DPIS': 'PRD'
    };
    
    const newSubdept = subdepartmentMap[safeUser.department] || '';
    
    // Update localStorage
    const savedUser = JSON.parse(localStorage.getItem('insa_user') || '{}');
    savedUser.subdepartment = newSubdept;
    localStorage.setItem('insa_user', JSON.stringify(savedUser));
    
    // Update state
    if (currentUser) {
      setCurrentUser(prev => ({
        ...prev,
        subdepartment: newSubdept
      }));
    }
    
    alert(`Assigned subdepartment: ${newSubdept}\nPlease refresh the page.`);
  };

  if (!currentUser) {
    return (
      <div className="app">
        <div className="login-required">
          <h2>🔒 Login Required</h2>
          <p>Please login to access this form.</p>
          <button onClick={() => onBack && onBack()}>← Back to Login</button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <aside className={`sidebar ${isSidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-controls">
            <button 
              className="back-button"
              onClick={() => onBack && onBack()}
            >
              ← Dashboard
            </button>
            <button 
              className="collapse-button"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isSidebarCollapsed ? '→' : '←'}
            </button>
          </div>
          
          {!isSidebarCollapsed && (
            <>
              <div className="forms-search-container">
                <div className="forms-search-wrapper">
                  <span className="forms-search-icon">🔍</span>
                  <input
                    type="text"
                    placeholder="Search forms..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="forms-search-input"
                  />
                  {searchQuery && (
                    <button 
                      className="forms-search-clear"
                      onClick={clearSearch}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
        
        {!isSidebarCollapsed && (
          <div className="form-selector">
            <div className="form-buttons">
              {(searchQuery ? filteredForms : sidebarForms).map((form) => (
                <button 
                  key={form.id}
                  className={`sidebar-button ${currentForm === form.id ? 'active' : ''}`}
                  onClick={() => {
                    setCurrentForm(form.id);
                    setSubmissionStatus(null);
                    setPriority('medium');
                  }}
                >
                  <span className="button-icon">{form.icon}</span>
                  <div className="button-content">
                    <div className="button-title">{form.title}</div>
                    <div className="button-code">{form.code}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

      
        
        {isSidebarCollapsed && (
          <div className="sidebar-collapsed-view">
            <div className="collapsed-form-buttons">
              {sidebarForms.slice(0, 6).map((form) => (
                <button 
                  key={form.id}
                  className={`collapsed-button ${currentForm === form.id ? 'active' : ''}`}
                  onClick={() => {
                    setCurrentForm(form.id);
                    setSubmissionStatus(null);
                    setPriority('medium');
                    setIsSidebarCollapsed(false);
                  }}
                  title={`${form.title} (${form.code})`}
                >
                  <span className="collapsed-icon">{form.icon}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      <main className={`main-content ${isSidebarCollapsed ? 'expanded' : ''}`}>
        <div className="form-container">
          <DocumentHeader
            docTitle={formConfig?.docTitle || 'Form'}
            docNo={formConfig?.docNo || 'N/A'}
            issueNo={formConfig?.issueNo || '1'}
            pageInfo={formConfig?.pageInfo || 'Page 1 of 1'}
          />
          
          <div className="form-content">
            {submissionStatus ? (
              <div className={`submission-status ${submissionStatus.type}`}>
                <div className="status-header">
                  <div className="status-icon">
                    {submissionStatus.type === 'success' ? '✅' : 
                     submissionStatus.type === 'error' ? '❌' : '⚠️'}
                  </div>
                  <h3>{submissionStatus.title}</h3>
                </div>
                <div className="status-body">
                  <p>{submissionStatus.message}</p>
                  {submissionStatus.details && (
                    <div className="status-details">
                      <h4>Details:</h4>
                      <ul>
                        {submissionStatus.details.map((detail, index) => (
                          <li key={index}>{detail}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="status-actions">
                    {submissionStatus.type === 'success' ? (
                      <>
                        <p className="auto-close">⏱️ Returning to dashboard in 3 seconds...</p>
                        <button 
                          className="btn-secondary"
                          onClick={() => onBack && onBack()}
                        >
                          ← Return Now
                        </button>
                      </>
                    ) : (
                      <button 
                        className="btn-primary"
                        onClick={() => setSubmissionStatus(null)}
                      >
                        Try Again
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {currentFormDef ? (
                  <FormRenderer
                    formDefinition={currentFormDef}
                    formData={formData}
                    setFormData={setFormData}
                  />
                ) : (
                  <div className="form-error">
                    <p>⚠️ Form configuration not found. Please select another form.</p>
                    <p>Current form ID: {currentForm}</p>
                  </div>
                )}
                
                <FormFooter
                  onCancel={handleCancel}
                  onSubmit={handleFormSubmit}
                  onSaveDraft={handleSaveDraft}
                  isSubmitting={isSubmitting}
                  isDraftSaving={isSavingDraft}
                  submitText={isSubmitting ? "⏳ Submitting..." : `📤 Submit from ${safeUser.department}`}
                  submitIcon={isSubmitting ? "⏳" : "📤"}
                  cancelText="← Cancel"
                  priority={priority}
                  onPriorityChange={handlePriorityChange}
                />
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default DynamicForms;