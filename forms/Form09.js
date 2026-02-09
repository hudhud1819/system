// form09.js - Risk Assessment Form
export const RISK_ASSESSMENT = {
  formId: '09',
  formName: 'Risk Assessment Form',
  sections: [
    {
     
      rows: [
        {
          type: 'risk-assessment',
          name: 'risk_assessment',
          categories: [
            { name: 'Operational', description: 'Risks related to daily operations' },
            { name: 'Financial', description: 'Risks related to financial management' },
            { name: 'Compliance', description: 'Risks related to legal compliance' },
            { name: 'Strategic', description: 'Risks related to strategic objectives' },
            { name: 'Reputational', description: 'Risks related to organizational reputation' },
            { name: 'Technical', description: 'Risks related to technology systems' }
          ]
        }
      ]
    }
  ]
};