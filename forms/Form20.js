export const ROOT_CAUSE_ANALYSIS = {
  sections: [
    {
      sectionTitle: "ROOT CAUSE ANALYSIS FORM (5 Whys Technique)",
      rows: [
        {
          type: 'form20-root-cause',
          name: 'root_cause_analysis'
        }
      ]
    }
  ]
};

// Or for simpler forms:
export const FORM20_SIMPLE = {
  sections: [
    {
      rows: [
        {
          type: 'instruction-block',
          title: 'Instruction:',
          content: [
            'Define the Non-conformity: Start by clearly stating the specific issue you\'re trying to solve.',
            'Ask "Why" Five Times (or less):',
            '   ◦ Write down the answer clearly below the problem statement.',
            '   ◦ Based on the answer to the first "Why," ask another "Why" question about that answer.',
            '   ◦ Continue asking "Why" and recording the answers until you reach the root cause.',
            'Identify the Root Cause: The root cause should be the underlying reason for the problem, not just a symptom.'
          ]
        },
        {
          type: 'instruction-block',
          title: '5 Whys Technique',
          content: []
        },
        {
          label: "Non-Conformity:",
          name: "nonConformity",
          type: "textarea",
          placeholder: "Enter the non-conformity here..."
        },
        {
          type: 'why-because-pair',
          number: 1,
          whyName: 'why1',
          becauseName: 'because1'
        },
        {
          type: 'why-because-pair',
          number: 2,
          whyName: 'why2',
          becauseName: 'because2'
        },
        {
          type: 'why-because-pair',
          number: 3,
          whyName: 'why3',
          becauseName: 'because3'
        },
        {
          type: 'why-because-pair',
          number: 4,
          whyName: 'why4',
          becauseName: 'because4'
        },
        {
          type: 'why-because-pair',
          number: 5,
          whyName: 'why5',
          becauseName: 'because5'
        }
      ]
    }
  ]
};