import React, { useState, useEffect } from 'react';
import './HeadDashboard.css';

const HeadDashboard = ({ user, activeTab, onTabChange }) => {
  // State for department overview
  const [departmentData, setDepartmentData] = useState({
    totalEmployees: 0,
    activeSubdepartments: 0,
    pendingRequests: 0,
    pendingComplaints: 0,
    totalRequests: 0,
    totalComplaints: 0,
    performance: {
      requestCompletionRate: 0,
      complaintResolutionRate: 0,
      avgRequestTime: '0 days',
      avgComplaintTime: '0 days'
    }
  });
  
  // State for all data
  const [allRequests, setAllRequests] = useState([]);
  const [allComplaints, setAllComplaints] = useState([]);
  const [subdepartments, setSubdepartments] = useState([]);
  
  // State for filtering
  const [activeSubdepartment, setActiveSubdepartment] = useState('all');
  const [filters, setFilters] = useState({
    requests: { status: 'all', priority: 'all', search: '' },
    complaints: { status: 'all', priority: 'all', search: '' },
    notifications: { status: 'all' }
  });
  
  // State for loading
  const [loading, setLoading] = useState({
    overview: false,
    requests: false,
    complaints: false,
    notifications: false
  });

  // State for pagination
  const [pagination, setPagination] = useState({
    requests: { page: 1, limit: 50, total: 0, pages: 1 },
    complaints: { page: 1, limit: 50, total: 0, pages: 1 },
    notifications: { page: 1, limit: 50, total: 0, pages: 1 }
  });

  // State for feedback modal
  const [feedbackModal, setFeedbackModal] = useState({
    isOpen: false,
    complaint: null,
    feedback: '',
    loading: false,
    error: ''
  });

  // State for view details modal
  const [detailsModal, setDetailsModal] = useState({
    isOpen: false,
    complaint: null,
    selectedStatus: ''
  });

  // State for assign modal
  const [assignModal, setAssignModal] = useState({
    isOpen: false,
    complaint: null,
    staffMembers: [],
    selectedStaff: null,
    loading: false,
    error: ''
  });

  // State for confirmation modal
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null,
    onCancel: null
  });

  // State for notifications
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsPolling, setNotificationsPolling] = useState(null);

  const [pendingComplaintId, setPendingComplaintId] = useState(null);
  
  // API base URL - Fixed
  const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001';

  // Add debug logging
  console.log('🔧 HeadDashboard Component Mounted');
  console.log('🔧 User:', user);
  console.log('🔧 Active Tab:', activeTab);
  console.log('🔧 API Base URL:', API_BASE_URL);
  console.log('🔧 User Department:', user?.department);

  // Add this useEffect to check for pending complaint highlights
  useEffect(() => {
    if (activeTab === 'customer-complaint' && allComplaints.length > 0) {
      if (pendingComplaintId) {
        setTimeout(() => {
          const complaintElement = document.querySelector(`[data-complaint-id="${pendingComplaintId}"]`);
          if (complaintElement) {
            complaintElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
            complaintElement.style.backgroundColor = '#e8f4fd';
            complaintElement.style.transition = 'background-color 0.3s';
            
            setTimeout(() => {
              complaintElement.style.backgroundColor = '';
            }, 3000);
          }
          setPendingComplaintId(null);
        }, 500);
      }
    }
  }, [allComplaints, activeTab, pendingComplaintId]);

  // Fetch all data on component mount
  useEffect(() => {
    if (user?.department) {
      console.log(`🏢 Head Dashboard initialized for ${user.department} department`);
      fetchDepartmentStructure();
      fetchOverviewData();
      fetchAllRequests();
      fetchAllComplaints();
      setupNotificationPolling();
    }
    
    return () => {
      if (notificationsPolling) {
        clearInterval(notificationsPolling);
      }
    };
  }, [user]);

  // Fetch data when activeTab changes
  useEffect(() => {
    if (activeTab === 'department-requests') {
      fetchAllRequests();
    } else if (activeTab === 'customer-complaint') {
      fetchAllComplaints();
    } else if (activeTab === 'notifications') {
      fetchDepartmentNotifications();
    }
  }, [activeSubdepartment, filters, activeTab]);

  // Setup polling for notifications
  const setupNotificationPolling = () => {
    if (notificationsPolling) {
      clearInterval(notificationsPolling);
    }
    
    // Fetch immediately
    fetchDepartmentNotifications().catch(err => {
      console.error('Error in initial notification fetch:', err);
    });
    
    // Set up polling every 30 seconds
    const interval = setInterval(() => {
      if (user?.department) {
        console.log('🔄 Polling for new department notifications...');
        fetchDepartmentNotifications().catch(err => {
          console.error('Error in notification polling:', err);
        });
      }
    }, 30000);
    
    setNotificationsPolling(interval);
    return interval;
  };

  // CRITICAL FIX: Fetch department-specific complaint notifications
  const fetchDepartmentNotifications = async () => {
    if (!user?._id || !user?.department) {
      console.log('❌ Cannot fetch notifications: User or department missing');
      return;
    }
    
    setLoading(prev => ({ ...prev, notifications: true }));
    
    try {
      console.log(`🔔 Fetching complaint notifications for ${user.department} department...`);
      
      // 1. First, get all complaints from this department
      const complaintsResponse = await fetch(
        `${API_BASE_URL}/api/complaints/department/${user.department}?limit=100&status=all`
      );
      const complaintsData = await complaintsResponse.json();
      
      let departmentNotifications = [];
      
      if (complaintsData.success && complaintsData.data) {
        // Convert recent complaints to notification format
        const recentComplaints = complaintsData.data
          .filter(complaint => {
            // Only include complaints from the last 30 days
            const complaintDate = new Date(complaint.createdAt);
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            return complaintDate > thirtyDaysAgo;
          })
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 20); // Limit to 20 most recent
        
        departmentNotifications = recentComplaints.map(complaint => {
          // Create notification object from complaint
          return {
            _id: complaint._id,
            userId: user._id,
            userEmail: user.email,
            type: getNotificationTypeFromComplaint(complaint),
            title: getNotificationTitleFromComplaint(complaint),
            message: getNotificationMessageFromComplaint(complaint),
            complaintId: complaint._id,
            complaintTitle: complaint.title || 'Customer Complaint',
            requesterName: complaint.requesterName,
            assignedToSubdepartment: complaint.assignedToSubdepartment,
            department: complaint.assignedToDepartment,
            status: 'unread', // Default for new complaints
            priority: complaint.priority || 'medium',
            createdAt: complaint.createdAt || new Date(),
            updatedAt: complaint.updatedAt || complaint.createdAt,
            actionable: true,
            actionLink: `/complaints/${complaint._id}`
          };
        });
      }
      
      // 2. Try to get real notifications for this department head
      try {
        const notificationResponse = await fetch(
          `${API_BASE_URL}/api/notifications/${user._id}?limit=50`
        );
        const notificationData = await notificationResponse.json();
        
        if (notificationData.success && notificationData.data) {
          // Filter to get only complaint notifications for this department
          const filteredNotifications = notificationData.data.filter(notification => {
            // Must be a complaint notification
            const isComplaintNotification = notification.type && 
              notification.type.includes('complaint');
            
            if (!isComplaintNotification) return false;
            
            // Check if notification has department field and matches
            if (notification.department) {
              return notification.department === user.department;
            }
            
            // If no department field, check if we can find matching complaint
            if (notification.complaintId) {
              const matchingComplaint = allComplaints.find(
                comp => comp._id === notification.complaintId
              );
              return matchingComplaint && matchingComplaint.assignedToDepartment === user.department;
            }
            
            return false;
          });
          
          // Combine both sources
          const allNotifications = [...filteredNotifications, ...departmentNotifications];
          
          // Remove duplicates by complaintId
          const uniqueNotifications = [];
          const seenComplaintIds = new Set();
          
          allNotifications.forEach(notification => {
            const complaintId = notification.complaintId || notification._id;
            if (!seenComplaintIds.has(complaintId)) {
              seenComplaintIds.add(complaintId);
              uniqueNotifications.push(notification);
            }
          });
          
          // Sort by date (newest first)
          uniqueNotifications.sort((a, b) => {
            const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
            const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
            return dateB - dateA;
          });
          
          // Apply status filter
          let filteredNotificationsFinal = uniqueNotifications;
          if (filters.notifications.status !== 'all') {
            filteredNotificationsFinal = filteredNotificationsFinal.filter(notification => 
              notification.status === filters.notifications.status
            );
          }
          
          setNotifications(filteredNotificationsFinal);
          const unreadCount = filteredNotificationsFinal.filter(n => n.status === 'unread').length;
          setUnreadCount(unreadCount);
          
          console.log(`✅ Loaded ${filteredNotificationsFinal.length} complaint notifications for ${user.department} department`);
        }
      } catch (notificationError) {
        console.warn('Could not fetch real notifications, using complaint-based:', notificationError.message);
        // If real notifications fail, use complaint-based ones
        setNotifications(departmentNotifications);
        setUnreadCount(departmentNotifications.length);
      }
    } catch (error) {
      console.error('Error fetching department complaint notifications:', error);
      showTemporaryNotification('Failed to load department notifications', 'error');
    } finally {
      setLoading(prev => ({ ...prev, notifications: false }));
    }
  };

  // Helper functions for notification creation from complaints
  const getNotificationTypeFromComplaint = (complaint) => {
    if (complaint.status === 'resolved' || complaint.status === 'closed') {
      return 'complaint_resolved';
    } else if (complaint.assignedToUserId) {
      return 'complaint_assigned';
    } else if (complaint.status === 'in-progress') {
      return 'complaint_status_updated';
    } else {
      return 'complaint_submitted';
    }
  };

  const getNotificationTitleFromComplaint = (complaint) => {
    if (complaint.status === 'resolved' || complaint.status === 'closed') {
      return 'Complaint Resolved';
    } else if (complaint.assignedToUserId) {
      return 'Complaint Assigned';
    } else if (complaint.status === 'in-progress') {
      return 'Complaint In Progress';
    } else {
      return 'New Complaint';
    }
  };

  const getNotificationMessageFromComplaint = (complaint) => {
    const ref = complaint.referenceNumber || complaint._id?.toString().slice(-6);
    const subdept = complaint.assignedToSubdepartment || 'Unknown sub-department';
    
    if (complaint.status === 'resolved' || complaint.status === 'closed') {
      return `Complaint ${ref} has been resolved in ${subdept}`;
    } else if (complaint.assignedToUserId) {
      return `Complaint ${ref} assigned to staff in ${subdept}`;
    } else if (complaint.status === 'in-progress') {
      return `Complaint ${ref} is being processed in ${subdept}`;
    } else {
      return `New complaint ${ref} submitted in ${subdept}`;
    }
  };

  // Show temporary notification
  const showTemporaryNotification = (message, type = 'info') => {
    const notification = document.createElement('div');
    notification.className = `temp-notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      background: ${type === 'error' ? '#f44336' : type === 'success' ? '#4caf50' : '#2196f3'};
      color: white;
      border-radius: 4px;
      z-index: 9999;
      box-shadow: 0 2px 5px rgba(0,0,0,0.2);
      animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    if (!document.querySelector('#notification-animations')) {
      const style = document.createElement('style');
      style.id = 'notification-animations';
      style.textContent = `
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
          from { transform: translateX(0); opacity: 1; }
          to { transform: translateX(100%); opacity: 0; }
        }
      `;
      document.head.appendChild(style);
    }
    
    setTimeout(() => {
      notification.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => {
        if (notification.parentNode) {
          document.body.removeChild(notification);
        }
      }, 300);
    }, 3000);
  };

  // Mark notifications as read
  const markNotificationsAsRead = async (notificationIds) => {
    if (!user?._id || notificationIds.length === 0) return;
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/notifications/mark-read`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user._id,
          notificationIds: notificationIds
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        // Update local state
        setNotifications(prev => prev.map(notification => 
          notificationIds.includes(notification._id) 
            ? { ...notification, status: 'read', readAt: new Date() }
            : notification
        ));
        
        // Update unread count
        const updatedUnreadCount = notifications.filter(n => 
          n.status === 'unread' && !notificationIds.includes(n._id)
        ).length;
        setUnreadCount(updatedUnreadCount);
        
        showTemporaryNotification(`${data.modifiedCount} notification(s) marked as read`, 'success');
      } else {
        console.warn('Failed to mark notifications as read:', data.message);
        showTemporaryNotification('Could not mark notifications as read', 'error');
      }
    } catch (error) {
      console.error('Error marking notifications as read:', error);
      showTemporaryNotification('Failed to mark notifications as read', 'error');
    }
  };

  // Mark single notification as read
  const markAsRead = (notificationId) => {
    markNotificationsAsRead([notificationId]);
  };

  // Mark all as read
  const markAllAsRead = () => {
    const unreadIds = notifications
      .filter(n => n.status === 'unread')
      .map(n => n._id);
    
    if (unreadIds.length > 0) {
      showConfirmation(
        'Mark All as Read',
        `Are you sure you want to mark all ${unreadIds.length} complaint notifications as read?`,
        () => markNotificationsAsRead(unreadIds)
      );
    } else {
      showTemporaryNotification('No unread complaint notifications', 'info');
    }
  };

  // Clear all notifications
  const clearAllNotifications = () => {
    if (notifications.length === 0) return;
    
    showConfirmation(
      'Clear All Complaint Notifications',
      'Are you sure you want to clear all complaint notifications for your department? This action cannot be undone.',
      () => {
        // Clear from local state only (for now)
        setNotifications([]);
        setUnreadCount(0);
        showTemporaryNotification('All complaint notifications cleared for your department', 'success');
      }
    );
  };

  // Handle notification click
  const handleNotificationClick = async (notification) => {
    console.log('📋 Department Head notification clicked:', notification);
    
    // Mark as read if unread
    if (notification.status === 'unread') {
      markAsRead(notification._id);
    }
    
    // If it's a complaint notification, open complaint details
    if (notification.complaintId) {
      const complaintId = notification.complaintId;
      
      try {
        showTemporaryNotification('Loading complaint details...', 'info');
        
        // First check if complaint is already in our list
        const existingComplaint = allComplaints.find(comp => comp._id === complaintId);
        
        if (existingComplaint) {
          // Verify it belongs to this department
          if (existingComplaint.assignedToDepartment !== user.department) {
            showTemporaryNotification('This complaint is not from your department', 'warning');
            return;
          }
          
          setDetailsModal({
            isOpen: true,
            complaint: existingComplaint,
            selectedStatus: existingComplaint.status || ''
          });
          
          // Switch to complaints tab if not already there
          if (activeTab !== 'customer-complaint') {
            try {
              if (onTabChange) {
                onTabChange('customer-complaint');
              } else {
                const event = new CustomEvent('tabChange', { 
                  detail: { tab: 'customer-complaint' } 
                });
                window.dispatchEvent(event);
              }
            } catch (e) {
              console.log('Tab change event not handled');
            }
          }
        } else {
          // Fetch complaint from server
          const response = await fetch(`${API_BASE_URL}/api/complaints/${complaintId}`);
          const data = await response.json();
          
          if (data.success) {
            // Verify it belongs to this department
            if (data.data.assignedToDepartment !== user.department) {
              showTemporaryNotification('This complaint is not from your department', 'warning');
              return;
            }
            
            setDetailsModal({
              isOpen: true,
              complaint: data.data,
              selectedStatus: data.data.status || ''
            });
            
            // Switch to complaints tab
            if (activeTab !== 'customer-complaint') {
              try {
                if (onTabChange) {
                  onTabChange('customer-complaint');
                } else {
                  const event = new CustomEvent('tabChange', { 
                    detail: { tab: 'customer-complaint' } 
                  });
                  window.dispatchEvent(event);
                }
              } catch (e) {
                console.log('Tab change event not handled');
              }
            }
          } else {
            showTemporaryNotification('Failed to load complaint details', 'error');
          }
        }
      } catch (error) {
        console.error('Error opening complaint:', error);
        showTemporaryNotification('Error loading complaint details', 'error');
      }
    }
  };

  // Get notification icon
  const getNotificationIcon = (type) => {
    if (type && type.includes('complaint')) {
      switch(type) {
        case 'complaint_submitted': return '📝';
        case 'complaint_assigned': return '👤';
        case 'complaint_status_updated': return '🔄';
        case 'complaint_resolved': return '✅';
        default: return '📋';
      }
    } else {
      return '🔔';
    }
  };

  // Get notification type label
  const getNotificationTypeLabel = (type) => {
    if (!type) return 'Complaint';
    
    const typeMap = {
      'complaint_submitted': 'New Complaint',
      'complaint_assigned': 'Complaint Assigned',
      'complaint_status_updated': 'Status Updated',
      'complaint_resolved': 'Complaint Resolved',
      'complaint': 'Complaint'
    };
    
    return typeMap[type] || type
      .replace(/_/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());
  };

  // Get notification priority color
  const getNotificationPriorityColor = (priority) => {
    if (!priority) return 'priority-normal';
    
    switch(priority) {
      case 'urgent': return 'priority-urgent';
      case 'high': return 'priority-high';
      case 'medium': return 'priority-medium';
      case 'low': return 'priority-low';
      default: return 'priority-normal';
    }
  };

  // Fetch department structure
  const fetchDepartmentStructure = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/departments`);
      const data = await response.json();
      
      if (data.success && data.data[user.department]) {
        const deptSubdepts = data.data[user.department].filter(subdept => subdept !== 'HEAD');
        setSubdepartments(deptSubdepts);
      }
    } catch (error) {
      console.error('Error fetching department structure:', error);
    }
  };

  // Fetch overview data
  const fetchOverviewData = async () => {
    setLoading(prev => ({ ...prev, overview: true }));
    try {
      const response = await fetch(`${API_BASE_URL}/api/head/overview/${user.department}`);
      const data = await response.json();
      
      if (data.success) {
        setDepartmentData({
          totalEmployees: data.data?.overview?.totalEmployees || 0,
          activeSubdepartments: data.data?.overview?.activeSubdepartments || 0,
          pendingRequests: data.data?.overview?.pendingRequests || 0,
          pendingComplaints: data.data?.overview?.pendingComplaints || 0,
          totalRequests: data.data?.overview?.totalRequests || 0,
          totalComplaints: data.data?.overview?.totalComplaints || 0,
          performance: data.data?.performance || {
            requestCompletionRate: 0,
            complaintResolutionRate: 0,
            avgRequestTime: '0 days',
            avgComplaintTime: '0 days'
          }
        });
      }
    } catch (error) {
      console.error('Error fetching overview:', error);
    } finally {
      setLoading(prev => ({ ...prev, overview: false }));
    }
  };

  // Fetch all requests - Only for this department
  const fetchAllRequests = async () => {
    setLoading(prev => ({ ...prev, requests: true }));
    try {
      const params = new URLSearchParams({
        limit: pagination.requests.limit,
        page: pagination.requests.page,
        department: user.department
      });
      
      if (activeSubdepartment !== 'all') {
        params.append('subdepartment', activeSubdepartment);
      }
      
      if (filters.requests.status !== 'all') {
        params.append('status', filters.requests.status);
      }
      
      if (filters.requests.priority !== 'all') {
        params.append('priority', filters.requests.priority);
      }
      
      if (filters.requests.search) {
        params.append('search', filters.requests.search);
      }
      
      const url = `${API_BASE_URL}/api/head/requests/${user.department}?${params.toString()}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.success) {
        // Filter by department on client side as well
        const filteredRequests = (data.data || []).filter(request => 
          request.requesterDepartment === user.department
        );
        
        setAllRequests(filteredRequests);
        setPagination(prev => ({ 
          ...prev, 
          requests: {
            page: data.pagination?.page || 1,
            limit: data.pagination?.limit || 50,
            total: filteredRequests.length,
            pages: data.pagination?.pages || 1
          }
        }));
        
        console.log(`✅ Loaded ${filteredRequests.length} department requests for ${user.department}`);
      }
    } catch (error) {
      console.error('Error fetching requests:', error);
      showTemporaryNotification('Failed to load department requests', 'error');
    } finally {
      setLoading(prev => ({ ...prev, requests: false }));
    }
  };

  // Fetch all complaints - Only for this department
  const fetchAllComplaints = async () => {
    setLoading(prev => ({ ...prev, complaints: true }));
    try {
      const params = new URLSearchParams({
        limit: pagination.complaints.limit,
        page: pagination.complaints.page,
        department: user.department
      });
      
      if (activeSubdepartment !== 'all') {
        params.append('subdepartment', activeSubdepartment);
      }
      
      if (filters.complaints.status !== 'all') {
        params.append('status', filters.complaints.status);
      }
      
      if (filters.complaints.search) {
        params.append('search', filters.complaints.search);
      }
      
      const url = `${API_BASE_URL}/api/complaints/department/${user.department}?${params.toString()}`;
      console.log(`📋 Fetching complaints for ${user.department}: ${url}`);
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.success) {
        // Filter by department on client side as well
        const filteredComplaints = (data.data || []).filter(complaint => 
          complaint.assignedToDepartment === user.department
        );
        
        setAllComplaints(filteredComplaints);
        setPagination(prev => ({ 
          ...prev, 
          complaints: {
            page: data.pagination?.page || 1,
            limit: data.pagination?.limit || 50,
            total: filteredComplaints.length,
            pages: data.pagination?.pages || 1
          }
        }));
        
        console.log(`✅ Loaded ${filteredComplaints.length} complaints for ${user.department} department`);
        
        // Refresh notifications when complaints are loaded
        fetchDepartmentNotifications();
      }
    } catch (error) {
      console.error('Error fetching department complaints:', error);
      showTemporaryNotification('Failed to load department complaints', 'error');
    } finally {
      setLoading(prev => ({ ...prev, complaints: false }));
    }
  };

  // Open feedback modal
  const openFeedbackModal = (complaint) => {
    setFeedbackModal({
      isOpen: true,
      complaint: complaint,
      feedback: '',
      loading: false,
      error: ''
    });
  };

  // Close feedback modal
  const closeFeedbackModal = () => {
    setFeedbackModal({
      isOpen: false,
      complaint: null,
      feedback: '',
      loading: false,
      error: ''
    });
  };

  // Submit feedback
  const submitFeedback = async () => {
    if (!feedbackModal.feedback.trim()) {
      setFeedbackModal(prev => ({
        ...prev,
        error: 'Feedback cannot be empty'
      }));
      return;
    }

    setFeedbackModal(prev => ({ ...prev, loading: true, error: '' }));

    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints/${feedbackModal.complaint._id}/add-comment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          comment: feedbackModal.feedback,
          userId: user._id,
          isInternal: false
        })
      });

      const data = await response.json();

      if (data.success) {
        fetchAllComplaints();
        fetchDepartmentNotifications();
        closeFeedbackModal();
        showConfirmation(
          'Feedback Submitted', 
          `Feedback has been sent to ${feedbackModal.complaint.requesterName} successfully! They have been notified.`
        );
      } else {
        setFeedbackModal(prev => ({
          ...prev,
          error: data.message || 'Failed to submit feedback'
        }));
      }
    } catch (error) {
      setFeedbackModal(prev => ({
        ...prev,
        error: 'Error submitting feedback: ' + error.message
      }));
    } finally {
      setFeedbackModal(prev => ({ ...prev, loading: false }));
    }
  };

  // Show confirmation dialog
  const showConfirmation = (title, message, onConfirm, onCancel) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm: onConfirm || (() => {}),
      onCancel: onCancel || (() => {})
    });
  };

  // Close confirmation dialog
  const closeConfirmation = () => {
    setConfirmModal({
      isOpen: false,
      title: '',
      message: '',
      onConfirm: null,
      onCancel: null
    });
  };

  // Handle confirm action
  const handleConfirm = () => {
    if (confirmModal.onConfirm) {
      confirmModal.onConfirm();
    }
    closeConfirmation();
  };

  // Update complaint status
 // ✅ CORRECT FUNCTION
const updateComplaintStatus = async (complaintId, newStatus) => {
  if (!complaintId || !newStatus) {
    console.log('❌ Missing complaintId or newStatus');
    return;
  }
  
  console.log(`🔄 Department Head ${user.name} updating complaint ${complaintId} to ${newStatus}`);
  showTemporaryNotification('Updating status...', 'info');
  
  try {
    // ✅ USE THE CORRECT ENDPOINT
    const response = await fetch(`${API_BASE_URL}/api/complaints/${complaintId}/update-status`, {
      method: 'PUT',  // ✅ Use PUT method
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        // ✅ CORRECT REQUEST BODY
        status: newStatus,  // This is the main field the backend expects
        updatedBy: {
          _id: user._id,
          name: user.name,
          role: user.role,
          department: user.department,
          subdepartment: user.subdepartment || 'HEAD'
        },
        notes: `Status updated to ${newStatus} by Department Head ${user.name}`
      })
    });

    const data = await response.json();
    console.log('✅ Status update response:', data);

    if (data.success) {
      // ✅ Update details modal
      if (detailsModal.complaint && detailsModal.complaint._id === complaintId) {
        setDetailsModal(prev => ({
          ...prev,
          complaint: {
            ...prev.complaint,
            status: newStatus,
            updatedAt: new Date().toISOString()
          },
          selectedStatus: newStatus
        }));
      }
      
      // ✅ Update all complaints list
      setAllComplaints(prev => 
        prev.map(comp => 
          comp._id === complaintId 
            ? { 
                ...comp, 
                status: newStatus, 
                updatedAt: new Date().toISOString() 
              }
            : comp
        )
      );
      
      // ✅ Refresh notifications
      fetchDepartmentNotifications();
      
      showTemporaryNotification(`✅ Status updated to ${newStatus}`, 'success');
      
      // ✅ Refresh complaints list after 1 second
      setTimeout(() => {
        fetchAllComplaints();
      }, 1000);
    } else {
      console.error('❌ Failed to update status:', data.message);
      showTemporaryNotification(`❌ ${data.message || 'Failed to update status'}`, 'error');
    }
  } catch (error) {
    console.error('❌ Error updating status:', error);
    showTemporaryNotification(`❌ Error: ${error.message}`, 'error');
  }
};

  // Handle status change in modal
 // ✅ CORRECT STATUS CHANGE HANDLER
const handleStatusChangeInModal = (e) => {
  const newStatus = e.target.value;
  console.log(`📝 Status change request: ${newStatus} for complaint ${detailsModal.complaint?._id}`);
  
  if (!newStatus || !detailsModal.complaint) {
    console.log('❌ Missing status or complaint');
    return;
  }
  
  // Don't update if status hasn't changed
  if (newStatus === detailsModal.complaint.status) {
    console.log(`ℹ️ Status unchanged: ${newStatus}`);
    showTemporaryNotification('Status is already set to this value', 'info');
    return;
  }
  
  // ✅ Update the selected status in modal
  setDetailsModal(prev => ({
    ...prev,
    selectedStatus: newStatus
  }));
  
  // ✅ Call the update function
  updateComplaintStatus(detailsModal.complaint._id, newStatus);
};

  // Open assign modal
  const openAssignModal = async (complaint) => {
    try {
      setAssignModal(prev => ({ ...prev, loading: true }));
      const response = await fetch(`${API_BASE_URL}/api/users/department/${user.department}`);
      const data = await response.json();
      
      if (data.success) {
        const staffMembers = data.data.filter(person => 
          person.role === 'employee' || person.role === 'requester'
        );
        
        setAssignModal({
          isOpen: true,
          complaint: complaint,
          staffMembers: staffMembers,
          selectedStaff: null,
          loading: false,
          error: staffMembers.length === 0 ? 'No staff members found in this department' : ''
        });
      } else {
        setAssignModal({
          isOpen: true,
          complaint: complaint,
          staffMembers: [],
          selectedStaff: null,
          loading: false,
          error: data.message || 'Failed to load staff members'
        });
      }
    } catch (error) {
      setAssignModal({
        isOpen: true,
        complaint: complaint,
        staffMembers: [],
        selectedStaff: null,
        loading: false,
        error: 'Error loading staff members: ' + error.message
      });
    }
  };

  // Close assign modal
  const closeAssignModal = () => {
    setAssignModal({
      isOpen: false,
      complaint: null,
      staffMembers: [],
      selectedStaff: null,
      loading: false,
      error: ''
    });
  };

  // Assign complaint to selected staff
  const assignComplaint = async () => {
    if (!assignModal.selectedStaff) {
      setAssignModal(prev => ({ ...prev, error: 'Please select a staff member' }));
      return;
    }

    setAssignModal(prev => ({ ...prev, loading: true, error: '' }));

    try {
      const assignResponse = await fetch(`${API_BASE_URL}/api/complaints/${assignModal.complaint._id}/assign`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          assignedToUserId: assignModal.selectedStaff._id,
          assignedBy: {
            _id: user._id,
            name: user.name,
            role: user.role,
            department: user.department,
            subdepartment: user.subdepartment
          },
          notes: `Assigned by department head`
        })
      });
      
      const assignData = await assignResponse.json();
      
      if (assignData.success) {
        fetchAllComplaints();
        fetchDepartmentNotifications();
        closeAssignModal();
        showConfirmation('Complaint Assigned', `Complaint has been assigned to ${assignModal.selectedStaff.name}`);
      } else {
        setAssignModal(prev => ({ 
          ...prev, 
          error: 'Failed to assign: ' + assignData.message,
          loading: false 
        }));
      }
    } catch (error) {
      setAssignModal(prev => ({ 
        ...prev, 
        error: 'Error assigning complaint: ' + error.message,
        loading: false 
      }));
    }
  };

  // Open details modal
  const openDetailsModal = async (complaint) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints/${complaint._id}`);
      const data = await response.json();
      
      if (data.success) {
        setDetailsModal({
          isOpen: true,
          complaint: data.data,
          selectedStatus: data.data.status || ''
        });
      }
    } catch (error) {
      console.error('Error fetching complaint details:', error);
      setDetailsModal({
        isOpen: true,
        complaint: complaint,
        selectedStatus: complaint.status || ''
      });
    }
  };

  // Close details modal
  const closeDetailsModal = () => {
    setDetailsModal({
      isOpen: false,
      complaint: null,
      selectedStatus: ''
    });
  };

  // Handle filter changes
  const handleFilterChange = (type, filterType, value) => {
    setFilters(prev => ({
      ...prev,
      [type]: { ...prev[type], [filterType]: value }
    }));
    
    if (filterType === 'search') {
      setPagination(prev => ({
        ...prev,
        [type]: { ...prev[type], page: 1 }
      }));
    }
    
    if (activeTab === 'notifications' && type === 'notifications') {
      fetchDepartmentNotifications();
    }
  };

  // Handle pagination
  const handlePageChange = (type, newPage) => {
    setPagination(prev => ({
      ...prev,
      [type]: { ...prev[type], page: newPage }
    }));
    
    if (type === 'requests') {
      fetchAllRequests();
    } else if (type === 'complaints') {
      fetchAllComplaints();
    } else if (type === 'notifications') {
      fetchDepartmentNotifications();
    }
  };

  // Helper functions for UI
  const getStatusBadge = (status, type = 'request') => {
    const baseClass = 'status-indicator';
    
    if (!status) return <span className={`${baseClass} unknown`}>Unknown</span>;
    
    if (type === 'request') {
      switch(status.toLowerCase()) {
        case 'pending':
          return <span className={`${baseClass} pending`}>⏳ Pending</span>;
        case 'completed':
          return <span className={`${baseClass} completed`}>✅ Completed</span>;
        case 'rejected':
          return <span className={`${baseClass} rejected`}>❌ Rejected</span>;
        case 'returned':
          return <span className={`${baseClass} returned`}>↩️ Returned</span>;
        case 'forwarded':
          return <span className={`${baseClass} forwarded`}>📤 Forwarded</span>;
        default:
          if (status.includes('under-')) {
            return <span className={`${baseClass} under-review`}>🔍 Under Review</span>;
          }
          return <span className={`${baseClass} unknown`}>{status}</span>;
      }
    } else {
      switch(status.toLowerCase()) {
        case 'pending':
          return <span className={`${baseClass} pending`}>⏳ Pending</span>;
        case 'in-progress':
          return <span className={`${baseClass} in-progress`}>🔧 In Progress</span>;
        case 'resolved':
          return <span className={`${baseClass} resolved`}>✅ Resolved</span>;
        case 'closed':
          return <span className={`${baseClass} closed`}>🔒 Closed</span>;
        default:
          return <span className={`${baseClass} unknown`}>{status}</span>;
      }
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  const timeAgo = (dateString) => {
    if (!dateString) return 'Unknown';
    try {
      const date = new Date(dateString);
      const now = new Date();
      const seconds = Math.floor((now - date) / 1000);
      
      let interval = Math.floor(seconds / 31536000);
      if (interval >= 1) return `${interval}y ago`;
      
      interval = Math.floor(seconds / 2592000);
      if (interval >= 1) return `${interval}mo ago`;
      
      interval = Math.floor(seconds / 86400);
      if (interval >= 1) return `${interval}d ago`;
      
      interval = Math.floor(seconds / 3600);
      if (interval >= 1) return `${interval}h ago`;
      
      interval = Math.floor(seconds / 60);
      if (interval >= 1) return `${interval}m ago`;
      
      return 'Just now';
    } catch (error) {
      return 'Invalid Date';
    }
  };

  // Render notifications tab content
  const renderNotifications = () => (
    <div className="dept-content">
      {/* Notification Filter Controls */}
      <div className="dept-filters">
        <div className="dept-header">
          <h2>🔔 {user.department} Department Complaint Notifications</h2>
          <p className="dept-greeting">
            You are viewing complaint notifications only for {user.department} department
            {unreadCount > 0 && (
              <span className="unread-count-badge">
                {unreadCount} unread complaint{unreadCount !== 1 ? 's' : ''} in your department
              </span>
            )}
          </p>
        </div>
        
        <div className="filter-group">
          <button 
            className="dept-action-btn"
            onClick={markAllAsRead}
            disabled={unreadCount === 0 || loading.notifications}
          >
            ✅ Mark All Read
          </button>
          
          <button 
            className="dept-action-btn clear-btn"
            onClick={clearAllNotifications}
            disabled={notifications.length === 0 || loading.notifications}
          >
            🗑️ Clear All
          </button>
        </div>
        
        <button 
          className="dept-refresh-btn"
          onClick={fetchDepartmentNotifications}
          disabled={loading.notifications}
        >
          {loading.notifications ? 'Loading...' : '↻ Refresh'}
        </button>
      </div>
      
      {/* Notifications List */}
      <div className="dept-table-container">
        {loading.notifications ? (
          <div className="loading-state">
            <p>Loading complaint notifications for {user.department} department...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="empty-state">
            <p>No complaint notifications found for {user.department} department</p>
            <p className="empty-state-sub">All complaints in your department are up to date!</p>
          </div>
        ) : (
          <>
            <div className="notifications-list">
              {notifications.map(notification => (
                <div 
                  key={notification._id} 
                  className={`notification-card ${notification.status === 'unread' ? 'unread' : 'read'} ${getNotificationPriorityColor(notification.priority)}`}
                  onClick={() => handleNotificationClick(notification)}
                  title="Click to view complaint details"
                >
                  <div className="notification-icon">
                    {getNotificationIcon(notification.type)}
                  </div>
                  
                  <div className="notification-content">
                    <div className="notification-header">
                      <h4 className="notification-title">
                        {notification.title}
                        {notification.status === 'unread' && (
                          <span className="unread-indicator">●</span>
                        )}
                      </h4>
                      <span className="notification-time">{timeAgo(notification.createdAt)}</span>
                    </div>
                    
                    <p className="notification-message">
                      <strong>{user.department} Department:</strong> {notification.message}
                    </p>
                    
                    <div className="notification-footer">
                      <span className="notification-type">
                        {getNotificationTypeLabel(notification.type)}
                      </span>
                      
                      {notification.assignedToSubdepartment && (
                        <span className="notification-subdepartment">
                          🏢 {notification.assignedToSubdepartment}
                        </span>
                      )}
                      
                      <span className="notification-department">
                        🏛️ {user.department}
                      </span>
                      
                      <button 
                        className="mark-read-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          markAsRead(notification._id);
                        }}
                        disabled={notification.status === 'read'}
                      >
                        {notification.status === 'unread' ? 'Mark as Read' : '✓ Read'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );

  // Render content based on active tab
  const renderContent = () => {
    switch(activeTab) {
      case 'dashboard':
        return renderDashboard();
      case 'department-requests':
        return renderRequests();
      case 'customer-complaint':
        return renderComplaints();
      case 'notifications':
        return renderNotifications();
      default:
        return renderDashboard();
    }
  };

  const renderDashboard = () => (
    <div className="dept-content">
      <div className="dept-header">
        <h2>🎖️ {user.department} Department Head Dashboard</h2>
        <p className="dept-greeting">
          Welcome, {user.name}! You are managing the {user.department} department.
        </p>
        {unreadCount > 0 && (
          <div className="new-notification-alert-banner">
            🔔 You have {unreadCount} new complaint notification{unreadCount !== 1 ? 's' : ''} in {user.department} department
          </div>
        )}
      </div>
      
      {/* Stats Overview */}
      <div className="dept-stats-grid">
        <div className="dept-stat-box">
          <div className="dept-stat-icon">👥</div>
          <div className="dept-stat-details">
            <div className="dept-stat-number">{departmentData.totalEmployees}</div>
            <div className="dept-stat-title">Active Employees</div>
            <div className="dept-stat-subtitle">Across {departmentData.activeSubdepartments} sub-departments</div>
          </div>
        </div>
        
        <div className="dept-stat-box">
          <div className="dept-stat-icon">📄</div>
          <div className="dept-stat-details">
            <div className="dept-stat-number">{departmentData.totalRequests}</div>
            <div className="dept-stat-title">Total Requests</div>
            <div className="dept-stat-subtitle">{departmentData.pendingRequests} pending</div>
          </div>
        </div>
        
        <div className="dept-stat-box">
          <div className="dept-stat-icon">📋</div>
          <div className="dept-stat-details">
            <div className="dept-stat-number">{departmentData.totalComplaints}</div>
            <div className="dept-stat-title">Customer Complaints</div>
            <div className="dept-stat-subtitle">{departmentData.pendingComplaints} pending</div>
          </div>
        </div>
        
        <div className="dept-stat-box">
          <div className="dept-stat-icon">📊</div>
          <div className="dept-stat-details">
            <div className="dept-stat-number">{departmentData.performance.requestCompletionRate}%</div>
            <div className="dept-stat-title">Completion Rate</div>
            <div className="dept-stat-subtitle">{departmentData.performance.complaintResolutionRate}% complaints resolved</div>
          </div>
        </div>
      </div>
      
      {/* Quick Notification Preview */}
      {unreadCount > 0 && (
        <div className="notification-preview">
          <div className="notification-preview-header">
            <h4>🔔 Recent Department Complaint Notifications ({unreadCount})</h4>
            <button 
              className="view-all-btn"
              onClick={() => {
                if (onTabChange) {
                  onTabChange('notifications');
                } else {
                  const event = new CustomEvent('tabChange', { detail: { tab: 'notifications' } });
                  window.dispatchEvent(event);
                }
              }}
            >
              View All Department Notifications
            </button>
          </div>
          <div className="notification-preview-list">
            {notifications
              .filter(n => n.status === 'unread')
              .slice(0, 3)
              .map(notification => (
                <div 
                  key={notification._id} 
                  className="notification-preview-item"
                  onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    await handleNotificationClick(notification);
                  }}
                  title="Click to view complaint details"
                >
                  <div className="preview-icon">
                    {getNotificationIcon(notification.type)}
                  </div>
                  <div className="preview-content">
                    <div className="preview-title">
                      {notification.title}
                      <span className="preview-unread-dot"></span>
                    </div>
                    <div className="preview-message">
                      {notification.message.length > 60 
                        ? notification.message.substring(0, 60) + '...' 
                        : notification.message}
                    </div>
                    <div className="preview-time">{timeAgo(notification.createdAt)}</div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
      
      {/* Sub-department Overview */}
      <div className="dept-subdepartments">
        <h3>🏢 Sub-departments Overview</h3>
        <div className="subdept-grid">
          {subdepartments.map(subdept => (
            <div key={subdept} className="subdept-card">
              <div className="subdept-header">
                <h4>{subdept}</h4>
                <span className="subdept-badge">
                  {allRequests.filter(req => req.requesterSubdepartment === subdept).length} requests
                </span>
              </div>
              <div className="subdept-stats">
                <div className="subdept-stat">
                  <div className="subdept-stat-label">Complaints</div>
                  <div className="subdept-stat-number">
                    {allComplaints.filter(comp => comp.assignedToSubdepartment === subdept).length}
                  </div>
                </div>
                <div className="subdept-stat">
                  <div className="subdept-stat-label">Unresolved</div>
                  <div className="subdept-stat-number unresolved">
                    {allComplaints.filter(comp => 
                      comp.assignedToSubdepartment === subdept && 
                      (comp.status === 'pending' || comp.status === 'in-progress')
                    ).length}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderRequests = () => (
    <div className="dept-content">
      <div className="dept-header">
        <h2>📄 {user.department} Department Requests</h2>
        
      </div>
      
      {/* Filter Controls */}
      <div className="dept-filters">
        <div className="filter-group">
          <label>Sub-department:</label>
          <select 
            className="filter-control"
            value={activeSubdepartment}
            onChange={(e) => setActiveSubdepartment(e.target.value)}
          >
            <option value="all">All Sub-departments</option>
            {subdepartments.map(subdept => (
              <option key={subdept} value={subdept}>{subdept}</option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <label>Status:</label>
          <select 
            className="filter-control"
            value={filters.requests.status}
            onChange={(e) => handleFilterChange('requests', 'status', e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="under-review">Under Review</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
            <option value="forwarded">Forwarded</option>
          </select>
        </div>
        
        <button 
          className="dept-refresh-btn"
          onClick={fetchAllRequests}
          disabled={loading.requests}
        >
          {loading.requests ? 'Loading...' : '↻ Refresh'}
        </button>
      </div>
      
      {/* Requests Table */}
      <div className="dept-table-container">
        {loading.requests ? (
          <div className="loading-state">
            <p>Loading requests...</p>
          </div>
        ) : allRequests.length === 0 ? (
          <div className="empty-state">
            <p>No requests found for {activeSubdepartment === 'all' ? user.department : activeSubdepartment}</p>
          </div>
        ) : (
          <>
            <table className="dept-data-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Form Name</th>
                  <th>Requester</th>
                  <th>Sub-dept</th>
                  <th>Date Submitted</th>
                  <th>Status</th>

                </tr>
              </thead>
              <tbody>
                {allRequests.map(request => (
                  <tr key={request._id}>
                    <td className="data-cell-id">{(request._id || '').toString().slice(-6)}</td>
                    <td className="data-cell-name">
                      <strong>{request.formName || 'Untitled Request'}</strong>
                    </td>
                    <td className="data-cell-requester">
                      <div>{request.requesterName || 'Unknown'}</div>
                      <div className="data-cell-email">{request.requesterEmail || ''}</div>
                    </td>
                    <td className="data-cell-subdept">
                      <span className="subdept-label">{request.requesterSubdepartment || 'Unknown'}</span>
                    </td>
                    <td className="data-cell-date">
                      <div>{formatDate(request.createdAt)}</div>
                      <div className="data-cell-time">{timeAgo(request.createdAt)}</div>
                    </td>
                    <td className="data-cell-status">
                      {getStatusBadge(request.status, 'request')}
                    </td>
                
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );

  const renderComplaints = () => (
    <div className="dept-content">
      <div className="dept-header">
        <h2>📋 {user.department} Department Customer Complaints</h2>
        <p className="dept-greeting">
          Viewing complaints from {activeSubdepartment === 'all' ? 'all sub-departments' : activeSubdepartment}
        </p>
      </div>
      
      {/* Filter Controls */}
      <div className="dept-filters">
        <div className="filter-group">
          <label>Sub-department:</label>
          <select 
            className="filter-control"
            value={activeSubdepartment}
            onChange={(e) => setActiveSubdepartment(e.target.value)}
          >
            <option value="all">All Sub-departments</option>
            {subdepartments.map(subdept => (
              <option key={subdept} value={subdept}>{subdept}</option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <label>Status:</label>
          <select 
            className="filter-control"
            value={filters.complaints.status}
            onChange={(e) => handleFilterChange('complaints', 'status', e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        
        <button 
          className="dept-refresh-btn"
          onClick={fetchAllComplaints}
          disabled={loading.complaints}
        >
          {loading.complaints ? 'Loading...' : '↻ Refresh'}
        </button>
      </div>
      
      {/* Complaints Table */}
      <div className="dept-table-container">
        {loading.complaints ? (
          <div className="loading-state">
            <p>Loading complaints...</p>
          </div>
        ) : allComplaints.length === 0 ? (
          <div className="empty-state">
            <p>No complaints found for {activeSubdepartment === 'all' ? user.department : activeSubdepartment}</p>
          </div>
        ) : (
          <>
            <table className="dept-data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Requester</th>
                  <th>Sub-dept</th>
                  <th>Date Submitted</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {allComplaints.map(complaint => (
                  <tr 
                    key={complaint._id} 
                    data-complaint-id={complaint._id}
                    className="complaint-row"
                  >
                    <td className="data-cell-id">
                      <strong>{complaint.referenceNumber || (complaint._id || '').toString().slice(-6)}</strong>
                    </td>
                   
                    <td className="data-cell-requester">
                      <div>{complaint.requesterName || 'Unknown'}</div>
                      <div className="data-cell-email">{complaint.requesterEmail || ''}</div>
                    </td>
                    <td className="data-cell-subdept">
                      <span className="subdept-label">{complaint.assignedToSubdepartment || 'Unknown'}</span>
                    </td>
                    <td className="data-cell-date">
                      <div>{formatDate(complaint.createdAt)}</div>
                      <div className="data-cell-time">{timeAgo(complaint.createdAt)}</div>
                    </td>
                    <td className="data-cell-status">
                      {getStatusBadge(complaint.status, 'complaint')}
                    </td>
                    <td className="data-cell-actions">
                      <div className="action-buttons">
                        <div className="btn-group">
                          <button 
                            className="icon-btn view-icon"
                            onClick={() => openDetailsModal(complaint)}
                            title="View Details"
                          >
                            View 
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="head-dept-dashboard">
      {/* Temporary notifications container */}
      <div id="temp-notifications-container"></div>
      
      {renderContent()}

      {/* Modals */}
      
      {/* Feedback Modal */}
      {feedbackModal.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>📝 Provide Feedback</h3>
              <button className="modal-close" onClick={closeFeedbackModal}>×</button>
            </div>
            
            <div className="modal-body">
              {feedbackModal.error && (
                <div className="error-message">{feedbackModal.error}</div>
              )}
              
              <div className="complaint-info">
                <p><strong>Complaint:</strong> {feedbackModal.complaint?.title || 'Customer Complaint'}</p>
                <p><strong>Reference:</strong> {feedbackModal.complaint?.referenceNumber || feedbackModal.complaint?._id?.toString().slice(-6)}</p>
                <p><strong>Requester:</strong> {feedbackModal.complaint?.requesterName || 'Unknown'}</p>
                <p><strong>Current Status:</strong> {getStatusBadge(feedbackModal.complaint?.status, 'complaint')}</p>
              </div>
              
              <div className="feedback-form">
                <label htmlFor="feedback">Your Feedback/Response:</label>
                <textarea
                  id="feedback"
                  className="feedback-textarea"
                  placeholder="Enter your feedback or response to the requester..."
                  value={feedbackModal.feedback}
                  onChange={(e) => setFeedbackModal(prev => ({ ...prev, feedback: e.target.value }))}
                  rows={6}
                />
                
                <div className="feedback-tips">
                  <small>💡 Tips: Be specific, professional, and provide clear next steps if needed.</small>
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button 
                className="modal-btn cancel-btn"
                onClick={closeFeedbackModal}
                disabled={feedbackModal.loading}
              >
                Cancel
              </button>
              <button 
                className="modal-btn submit-btn"
                onClick={submitFeedback}
                disabled={feedbackModal.loading}
              >
                {feedbackModal.loading ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {assignModal.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>👤 Assign Complaint</h3>
              <button className="modal-close" onClick={closeAssignModal}>×</button>
            </div>
            
            <div className="modal-body">
              {assignModal.error && (
                <div className="error-message">{assignModal.error}</div>
              )}
              
              <div className="complaint-info">
                <p><strong>Complaint:</strong> {assignModal.complaint?.title || 'Customer Complaint'}</p>
                <p><strong>Reference:</strong> {assignModal.complaint?.referenceNumber || assignModal.complaint?._id?.toString().slice(-6)}</p>
                <p><strong>Current Status:</strong> {getStatusBadge(assignModal.complaint?.status, 'complaint')}</p>
              </div>
              
              {assignModal.loading ? (
                <div className="loading-state">
                  <p>Loading staff members...</p>
                </div>
              ) : assignModal.staffMembers.length > 0 ? (
                <div className="staff-selection">
                  <label>Select Staff Member:</label>
                  <div className="staff-list">
                    {assignModal.staffMembers.map(staff => (
                      <div 
                        key={staff._id} 
                        className={`staff-item ${assignModal.selectedStaff?._id === staff._id ? 'selected' : ''}`}
                        onClick={() => setAssignModal(prev => ({ ...prev, selectedStaff: staff }))}
                      >
                        <div className="staff-name">{staff.name}</div>
                        <div className="staff-info">
                          <span className="staff-role">{staff.role}</span>
                          <span className="staff-subdept">{staff.subdepartment}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="empty-state">
                  <p>No staff members available in this department.</p>
                </div>
              )}
            </div>
            
            <div className="modal-footer">
              <button 
                className="modal-btn cancel-btn"
                onClick={closeAssignModal}
                disabled={assignModal.loading}
              >
                Cancel
              </button>
              <button 
                className="modal-btn submit-btn"
                onClick={assignComplaint}
                disabled={assignModal.loading || !assignModal.selectedStaff}
              >
                {assignModal.loading ? 'Assigning...' : 'Assign Complaint'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailsModal.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content details-modal">
            <div className="modal-header">
              <h3>Complaint Details - {user.department} Department</h3>
              <button className="modal-close" onClick={closeDetailsModal}>×</button>
            </div>
            
            <div className="modal-body">
              {detailsModal.complaint && (
                <div className="complaint-details">
                  <div className="detail-row">
                    <div className="detail-label">Reference Number:</div>
                    <div className="detail-value">
                      {detailsModal.complaint.referenceNumber || detailsModal.complaint._id?.toString().slice(-6)}
                    </div>
                  </div>
                  
                  <div className="detail-row">
                    <div className="detail-label">Title:</div>
                    <div className="detail-value">{detailsModal.complaint.title || 'Customer Complaint'}</div>
                  </div>
                  
                  <div className="detail-row">
                    <div className="detail-label">Description:</div>
                    <div className="detail-value description-text">
                      {detailsModal.complaint.description || 'No description provided'}
                    </div>
                  </div>
                  
                  <div className="detail-row">
                    <div className="detail-label">Requester:</div>
                    <div className="detail-value">
                      {detailsModal.complaint.requesterName || 'Unknown'} 
                    </div>
                  </div>
                  
                  <div className="detail-row">
                    <div className="detail-label">Assigned Department:</div>
                    <div className="detail-value">
                      {detailsModal.complaint.assignedToDepartment} / {detailsModal.complaint.assignedToSubdepartment}
                    </div>
                  </div>
                  
                  {/* Status Section */}
                  <div className="detail-row">
                    <div className="detail-label">Current Status:</div>
                    <div className="detail-value">
                      <div className="status-section">
                        <div className="current-status-display">
                          {getStatusBadge(detailsModal.complaint.status, 'complaint')}
                          <span className="status-updated-time">
                            {detailsModal.complaint.updatedAt 
                              ? `Updated ${timeAgo(detailsModal.complaint.updatedAt)}`
                              : ''
                            }
                          </span>
                        </div>
                        
                        <div className="status-change-section">
                          <div className="status-change-label">Change Status:</div>
                          <div className="status-select-wrapper">
                            <select 
                              className="status-change-select"
                              value={detailsModal.selectedStatus || detailsModal.complaint.status || ''}
                              onChange={handleStatusChangeInModal}
                              disabled={loading.complaints}
                            >
                              <option value="" disabled>-- Select New Status --</option>
                              <option value="pending">⏳ Pending</option>
                              <option value="in-progress">🔧 In Progress</option>
                              <option value="resolved">✅ Resolved</option>
                              <option value="closed">🔒 Closed</option>
                            </select>
                            
                            {loading.complaints ? (
                              <div className="status-saving">
                                ⏳ Saving changes...
                              </div>
                            ) : (
                              <div className="status-change-hint">
                                Select a status from the dropdown above to update
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {detailsModal.complaint.comments && detailsModal.complaint.comments.length > 0 && (
                    <div className="comments-section">
                      <h4>Comments/Updates:</h4>
                      <div className="comments-list">
                        {detailsModal.complaint.comments.map((comment, index) => (
                          <div key={index} className={`comment-item ${comment.isInternal ? 'internal-comment' : ''}`}>
                            <div className="comment-header">
                              <span className="comment-author">{comment.userName || 'System'}</span>
                              <span className="comment-role">{comment.userRole}</span>
                              <span className="comment-date">{formatDate(comment.createdAt)}</span>
                              {comment.isInternal && <span className="internal-tag">Internal</span>}
                            </div>
                            <div className="comment-text">{comment.comment}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            <div className="modal-footer">
              <button 
                className="modal-btn feedback-btn"
                onClick={() => {
                  closeDetailsModal();
                  openFeedbackModal(detailsModal.complaint);
                }}
              >
                💬 Add Feedback
              </button>
             
              <button 
                className="modal-btn close-btn"
                onClick={closeDetailsModal}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content confirm-modal">
            <div className="modal-header">
              <h3>{confirmModal.title}</h3>
            </div>
            
            <div className="modal-body">
              <p>{confirmModal.message}</p>
            </div>
            
            <div className="modal-footer">
              <button 
                className="modal-btn cancel-btn"
                onClick={() => {
                  if (confirmModal.onCancel) confirmModal.onCancel();
                  closeConfirmation();
                }}
              >
                Cancel
              </button>
              <button 
                className="modal-btn submit-btn"
                onClick={handleConfirm}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HeadDashboard;