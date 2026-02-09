// validationUtils.js
export const validationRules = {
  required: (value, rule) => {
    if (rule.required && (!value || value.toString().trim() === '')) {
      return rule.requiredMessage || 'This field is required';
    }
    return null;
  },

  pattern: (value, rule) => {
    if (rule.pattern && value && value.toString().trim() !== '') {
      const regex = new RegExp(rule.pattern);
      if (!regex.test(value)) {
        return rule.patternMessage || 'Invalid format';
      }
    }
    return null;
  },

  minLength: (value, rule) => {
    if (rule.minLength && value && value.toString().length < rule.minLength) {
      return `Minimum ${rule.minLength} characters required`;
    }
    return null;
  },

  maxLength: (value, rule) => {
    if (rule.maxLength && value && value.toString().length > rule.maxLength) {
      return `Maximum ${rule.maxLength} characters allowed`;
    }
    return null;
  },

  minValue: (value, rule) => {
    if (rule.minValue !== undefined && value && parseFloat(value) < rule.minValue) {
      return `Minimum value is ${rule.minValue}`;
    }
    return null;
  },

  maxValue: (value, rule) => {
    if (rule.maxValue !== undefined && value && parseFloat(value) > rule.maxValue) {
      return `Maximum value is ${rule.maxValue}`;
    }
    return null;
  },

  email: (value, rule) => {
    if (rule.email && value && value.toString().trim() !== '') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) {
        return 'Please enter a valid email address';
      }
    }
    return null;
  },

  phone: (value, rule) => {
    if (rule.phone && value && value.toString().trim() !== '') {
      const phoneRegex = /^[0-9+\-\s()]{10,15}$/;
      if (!phoneRegex.test(value)) {
        return 'Please enter a valid phone number';
      }
    }
    return null;
  },

  date: (value, rule) => {
    if (rule.date && value) {
      const date = new Date(value);
      if (isNaN(date.getTime())) {
        return 'Invalid date format';
      }
      
      if (rule.minDate) {
        const minDate = new Date(rule.minDate);
        if (date < minDate) {
          return `Date must be on or after ${minDate.toLocaleDateString()}`;
        }
      }
      
      if (rule.maxDate) {
        const maxDate = new Date(rule.maxDate);
        if (date > maxDate) {
          return `Date must be on or before ${maxDate.toLocaleDateString()}`;
        }
      }
    }
    return null;
  },

  custom: (value, rule, formData) => {
    if (rule.validate && typeof rule.validate === 'function') {
      const error = rule.validate(value, formData);
      return error || null;
    }
    return null;
  }
};

export const validateField = (fieldName, value, fieldRules, formData = {}) => {
  if (!fieldRules) return null;
  
  const errors = [];
  
  // Check all validation rules
  Object.keys(validationRules).forEach(ruleType => {
    if (fieldRules[ruleType] !== undefined) {
      const error = validationRules[ruleType](value, fieldRules, formData);
      if (error) errors.push(error);
    }
  });
  
  // Check custom validation function
  if (fieldRules.validate && typeof fieldRules.validate === 'function') {
    const customError = fieldRules.validate(value, formData);
    if (customError) errors.push(customError);
  }
  
  return errors.length > 0 ? errors : null;
};

export const validateForm = (formDefinition, formData) => {
  const errors = {};
  
  // Validate each section and row
  formDefinition.sections?.forEach(section => {
    section.rows?.forEach(row => {
      if (row.validationRules && row.name) {
        const fieldErrors = validateField(
          row.name, 
          formData[row.name], 
          row.validationRules, 
          formData
        );
        
        if (fieldErrors) {
          errors[row.name] = fieldErrors;
        }
      }
      
      // Special validation for complex forms
      switch (row.type) {
        case 'dynamic-table':
          const tableData = formData[row.name] || [];
          if (row.validationRules?.minRows && tableData.length < row.validationRules.minRows) {
            errors[row.name] = [`Minimum ${row.validationRules.minRows} rows required`];
          }
          if (row.validationRules?.maxRows && tableData.length > row.validationRules.maxRows) {
            errors[row.name] = [`Maximum ${row.validationRules.maxRows} rows allowed`];
          }
          break;
          
        case 'risk-assessment':
          // Validate risk assessment steps
          const riskData = formData[row.name];
          if (riskData) {
            const stepErrors = validateRiskAssessment(riskData, row.validationRules);
            if (Object.keys(stepErrors).length > 0) {
              errors[row.name] = stepErrors;
            }
          }
          break;
          
        case 'form11-disciplinary':
          // Validate disciplinary form
          const discData = formData[row.name];
          if (discData) {
            const discErrors = validateDisciplinaryForm(discData);
            if (Object.keys(discErrors).length > 0) {
              errors[row.name] = discErrors;
            }
          }
          break;
      }
    });
  });
  
  // Apply custom form validation
  if (formDefinition.formValidation?.customValidation) {
    const customErrors = formDefinition.formValidation.customValidation(formData);
    Object.assign(errors, customErrors);
  }
  
  return errors;
};

// Special validators for complex forms
const validateRiskAssessment = (riskData, rules) => {
  const errors = {};
  
  // Step 1 validation
  if (!riskData.step1?.directorate) {
    errors['step1.directorate'] = ['Directorate is required'];
  }
  
  if (!riskData.step1?.assessmentNo) {
    errors['step1.assessmentNo'] = ['Assessment number is required'];
  }
  
  if (!riskData.step1?.riskArea) {
    errors['step1.riskArea'] = ['Risk area description is required'];
  }
  
  // Add more step validations as needed
  return errors;
};

const validateDisciplinaryForm = (discData) => {
  const errors = {};
  
  if (!discData.date) {
    errors.date = ['Date is required'];
  }
  
  if (!discData.plaintiff?.name) {
    errors['plaintiff.name'] = ['Plaintiff name is required'];
  }
  
  if (!discData.defendant?.name) {
    errors['defendant.name'] = ['Defendant name is required'];
  }
  
  if (!discData.case_description) {
    errors.case_description = ['Case description is required'];
  }
  
  return errors;
};