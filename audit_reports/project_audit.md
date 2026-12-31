# Project Audit Report: Vaccine AI Initiative

## Executive Summary
This audit analyzes two key documents from the vaccine-ai project:
1. **Jovial Job Desc.pdf** - 60-day implementation plan for a mobile application with ML/XAI for vaccine-related data interpretation
2. **Proposal -1-7.pdf** - 12-month research project proposal for a mobile app with XAI/NLP/ML for vaccine-related health communication in Rwanda

Both documents describe related but distinct projects with different scopes, timelines, and objectives.

---

## 1. Project Description Analysis

### From Jovial Job Desc.pdf:
- **Title/Goal**: Development of a mobile application integrated with Machine Learning and Explainable AI for vaccine-related data interpretation
- **Timeline**: 60 calendar days
- **Objective**: Mobile app connecting to Python-based analytical backend; backend prepares dataset, executes ML model, generates XAI explanations, returns results for visualization
- **Target**: One primary analytical use case from available dataset
- **Technology Stack**: Python/Pandas/Scikit-learn/XGBoost, FastAPI, PostgreSQL/SQLite, Flutter with SHAP/LIME for XAI
- **Minimum Viable Application**: Secure access, dataset summaries, one validated ML workflow, global and individual explanations, results visualization, basic technical documentation
- **Key Restrictions**: Not for individual medical diagnoses, must not prescribe vaccination, must replace guidance from health professionals
- **8-Phase Work Plan**: Requirements → Data prep → ML model → XAI → Backend → Flutter app → Integration → Final documentation

### From Proposal -1-7.pdf:
- **Title**: A Mobile Application based on Explainable Artificial Intelligence for Intelligent Health Communication on Vaccine Related Narratives
- **Institution**: University of Rwanda, College of Business and Economics
- **Timeline**: 12 months
- **Objective**: Mobile app using XAI + NLP + ML to enhance spread of dominant vaccine-related narratives in health communication channels in Rwanda
- **Research Focus**: Process communication data, extract dominant narratives related to vaccination, generate paraphrased texts to enhance communication
- **Evaluation**: Field study on randomly selected target population; compare perspectives before and after using the app
- **Evaluation Metrics**: Vaccine knowledge, attitudes, trust, and behavioral intention
- **Theoretical Framework**: Health Belief Model (HBM) combined with Human-in-the-Loop XAI framework
- **3-Phase Workflow over 12 months**:
  - Phase 1: Narrative Dataset Development (Months 1-3) - Collect data via FGDs and KIIs
  - Phase 2: Mobile Application Development (Months 4-6) - NLP models, app tailoring, co-design workshop
  - Phase 3: Mobile Application Deployment and Evaluation (Months 7-12) - Quasi-experimental design, data collection, analysis, dissemination

---

## 2. Audit Findings

### A. Scope Inconsistencies
| Aspect | Jovial Job Desc | Proposal -1-7 |
|--------|-----------------|---------------|
| **Primary Goal** | ML/XAI for vaccine data interpretation | XAI/NLP/ML for health communication on vaccine narratives |
| **Data Source** | "Deliverable 1 dataset" (assumed available) | Collected from Rwanda health communication channels (FGDs, KIIs, official sources) |
| **Target Users** | Researchers or authorized public-health personnel | Community health workers (CHWs), community members |
| **Evaluation** | Technical validation, model performance | User impact: knowledge, attitudes, trust, behavioral intention |
| **Timeline** | 60 days | 12 months |
| **Output** | Working mobile prototype | Research outputs: dataset, app, evaluation report |

### B. Technology Overlaps
Both projects share these common elements:
- Mobile application (Flutter/Dart)
- Machine Learning model training and prediction
- Explainable AI (SHAP/LIME)
- Backend API (FastAPI)
- Database (PostgreSQL/SQLite)
- Dataset preprocessing and pipeline

### C. Critical Gaps Identified

1. **Data Availability**: The Job Description assumes a "Deliverable 1 dataset" exists, but the Proposal describes a 3-month process to *collect* and develop this dataset.

2. **User Context Mismatch**: 
   - Job Description targets "researchers or authorized public-health personnel"
   - Proposal targets "Community health workers as primary users"
   - Different UI/UX requirements and accessibility considerations

3. **Evaluation Purpose Difference**:
   - Job Description: Technical correctness, model performance, XAI validity
   - Proposal: Behavioral change, knowledge gain, attitude change, trust building

4. **Scope Creep Risk**: The Job Description warns about "scope expansion" but the Proposal has broader research objectives (knowledge, attitudes, trust, behavioral intention) that extend beyond technical validation.

5. **Ethical Considerations**: 
   - Job Description mentions confirming "ethics, institutional, and data-protection requirements"
   - Proposal includes detailed ethical considerations and mentions needing ethical approval from University of Rwanda

6. **60-Day Feasibility**: The Job Description acknowledges risks including "60-day deadline may be missed" and recommends maintaining "one primary ML task and the minimum application modules."

---

## 3. Recommended Actions (Ibyo Namaze Gukora)

Based on this audit, here are the recommended actions to align and advance the project:

### Priority 1: Resolve Scope Definition
- [ ] Clarify whether this is a **60-day implementation prototype** (Job Description) or a **12-month research project** (Proposal)
- [ ] If implementation: Focus on technical validation with available/quickly-collectable data
- [ ] If research: Follow the 12-month methodology with proper data collection phases

### Priority 2: Align Target Users and Use Cases
- [ ] Decide on primary user group: Researchers/health officials vs. Community health workers
- [ ] If CHWs: Design simplified UI, consider digital literacy limitations
- [ ] If researchers: Include advanced analytics, data export, collaboration features

### Priority 3: Data Strategy Alignment
- [ ] If following Job Description timeline: Determine if existing dataset can support a minimal viable prototype
- [ ] If following Proposal timeline: Begin Phase 1 data collection immediately (Months 1-3)
- [ ] Document data dictionary and ethical clearance requirements regardless of path

### Priority 4: Evaluation Framework Alignment
- [ ] Define success metrics early:
  - Technical: Model accuracy, XAI quality, API responsiveness
  - User: Engagement, comprehension, trust (depending on target user)
- [ ] Plan for both technical validation AND user impact assessment

### Priority 5: Ethical and Compliance Prep
- [ ] Identify applicable data protection regulations (Rwanda GDPR equivalent, healthcare data rules)
- [ ] Plan for ethical approval if involving human subjects
- [ ] Implement pseudonymization/de-identification from the start

### Priority 6: Technology Stack Finalization
- [ ] Confirm database choice: PostgreSQL (full featured) vs. SQLite (prototype only)
- [ ] Define API contract between backend and mobile application
- [ ] Decide on XAI implementation: SHAP primary, LIME optional comparison

### Priority 7: Timeline Realignment
- [ ] If 60-day path: Reduce scope to absolutely minimum deliverables (D1-D8 acceptance criteria)
- [ ] If 12-month path: Follow the 3-phase structure with monthly milestones
- [ ] Document trade-offs between timeline, scope, and quality

### Priority 8: Integration of Both Documents' Strengths
- [ ] Use Job Description's **60-day work plan** as a rapid prototyping framework
- [ ] Use Proposal's **research methodology** for long-term credibility and user impact
- [ ] Consider a **phased approach**: 60-day prototype → 12-month research with iterative improvements

---

## 4. Immediate Next Steps

1. **Stakeholder meeting** to decide project nature (implementation vs. research)
2. **Dataset audit**: Check if existing data can support a minimal prototype within 60 days
3. **User group definition**: Primary users and their specific needs
4. **Ethics compliance check**: Requirements for the chosen path
5. **Revised project plan** documenting chosen approach, timeline, and success metrics

---

*Audit completed on 2026-11-25*
*Documents analyzed: Jovial Job Desc.pdf and Proposal -1-7.pdf from docs/Job Description/ directory*