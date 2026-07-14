import ArticlesCard from "../ui/articlesCard";


const Articles = () => {

    const mockArticlesData = [
      {
        id: "e4a21b89-3c7d-4e9f-8102-123456789abc",
        title: "Getting Started with the Hospital Management Information System (HMIS)",
        slug: "getting-started-with-the-hospital-management-information-system-hmis",
        summary: "A comprehensive guide on how healthcare providers access, navigate, and perform daily clinical an administrative operations within HMIS.",
        content: `
          <h2>Overview</h2>
          <p>Welcome to the Hospital Management Information System (HMIS). This platform is designed to help healthcare
  facilities manage patient information, appointments, clinical records, billing, reporting, and administrative processes
  from a single centralized system.</p>
          <hr />
          <h2>System Requirements</h2>
          <p>Before using HMIS, ensure that you have:</p>
          <ul>
            <li>A computer, tablet, or mobile device with internet access.</li>
            <li>A supported web browser such as Google Chrome, Edge, Firefox, or Safari.</li>
            <li>Valid login credentials provided by your system administrator.</li>
          </ul>
          <hr />
          <h2>Accessing the System</h2>
          <ol>
            <li>Open your web browser.</li>
            <li>Enter the HMIS URL provided by your organization.</li>
            <li>Enter your username and password on the login screen.</li>
          </ol>
        `,
        status: "published", 
        article_type: "guide", 
        version: 2,
        author_id: "7b8c9d01-e2f3-4a5b-6c7d-8e9f01234567",
        author: {
          id: "7b8c9d01-e2f3-4a5b-6c7d-8e9f01234567",
          full_name: "Dr. Jane Kibaki",
          email: "jane.kibaki@tiberbu.health",
        },
        reviewed_by: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
        created_at: "2026-06-15T09:30:00.000Z",
        rejection_note: null,
        updated_at: "2026-07-01T14:22:00.000Z",
        published_at: "2026-07-01T14:25:00.000Z",
        last_reviewed_at: "2026-07-01T14:25:00.000Z",
        media_assets: [
          {
            id: "f9e8d7c6-b5a4-3f2e-1d0c-9b8a7f6e5d4c",
            file_name: "hmis-dashboard-overview.png",
            original_name: "dashboard-overview.png",
            mime_type: "image/png",
            is_image: true,
            file_size: 154820,
            url: "/api/v1/articles/media/f9e8d7c6-b5a4-3f2e-1d0c-9b8a7f6e5d4c",
            alt_text: "HMIS System Dashboard Overview",
          },
        ],
      },
      {
        id: "f8c7b6a5-4d3e-2f1a-0b9c-8d7e6f5a4b3c",
        title: "Patient Registration & Triage Standard Operating Procedure (SOP)",
        slug: "patient-registration-triage-standard-operating-procedure-sop",
        summary: "Step-by-step instructions for receptionists and nurses to register new patients and assign priority triage flags.",
        content: `
          <h2>1. Purpose</h2>
          <p>This SOP details the mandatory steps for registering incoming ambulatory and emergency patients in the HMIS
  system.</p>
          <h2>2. Workflow Steps</h2>
          <ol>
            <li>Search for existing patient records using national ID or phone number to prevent duplicates.</li>
            <li>If no match is found, click <strong>Create Patient</strong> and complete obligatory bio-data fields.</li>
            <li>Assign vital sign entries and triage severity category (Emergency, Urgent, Routine).</li>
          </ol>
        `,
        status: "published",
        article_type: "sop",
        version: 1,
        author_id: "7b8c9d01-e2f3-4a5b-6c7d-8e9f01234567",
        author: {
          id: "7b8c9d01-e2f3-4a5b-6c7d-8e9f01234567",
          full_name: "Dr. Jane Kibaki",
          email: "jane.kibaki@tiberbu.health",
        },
        reviewed_by: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
        rejection_note: null,
        created_at: "2026-07-02T11:00:00.000Z",
        updated_at: "2026-07-02T11:45:00.000Z",
        published_at: "2026-07-02T12:00:00.000Z",
        last_reviewed_at: "2026-07-02T12:00:00.000Z",
        media_assets: [],
      },
      {
        id: "b1c2d3e4-f5a6-7b8c-9d0e-1f2a3b4c5d6e",
        title: "How to Reset Forgotten Passwords and Unlock User Accounts",
        slug: "how-to-reset-forgotten-passwords-and-unlock-user-accounts",
        summary: "Frequently asked questions regarding account lockouts, password resets, and two-factor authenticationtroubleshooting.",
        content: `
          <h2>Frequently Asked Questions</h2>
          <p><strong>Q: What happens after 3 failed login attempts?</strong></p>
          <p>A: Your account is temporarily locked for 15 minutes. Contact your IT administrator or request a password reset link.</p>
        `,
        status: "pending_review",
        article_type: "faq",
        version: 1,
        author_id: "8c9d0e1f-2a3b-4c5d-6e7f-8a9b0c1d2e3f",
        author: {
          id: "8c9d0e1f-2a3b-4c5d-6e7f-8a9b0c1d2e3f",
          full_name: "Samuel Omondi",
          email: "samuel.omondi@tiberbu.health",
        },
        reviewed_by: null,
        rejection_note: null,
        created_at: "2026-07-10T16:15:00.000Z",
        updated_at: "2026-07-10T16:15:00.000Z",
        published_at: null,
        last_reviewed_at: null,
        media_assets: [],
      },
    ];
    

  return (
    <div className="h-auto p-4 w-full flex justify-between ">
        <ArticlesCard data={mockArticlesData}/>
    </div>
  )
}

export default Articles