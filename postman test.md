{
    "id": "27291fce-2ccc-456b-b93f-c43ff42da8cf",
    "slug": "",
    "status": "draft",
    "version": 1
}
 ## Module 6 — Workflow Approval
  The entire lifecycle of an article after it's written. Right now articles sit in  draft  forever. Module 6
  is the system that moves them through:

    draft → pending_review → published
                          ↘ rejected → (editor edits) → pending_review again
    published → archived
    ──────
  ### 1.  POST /articles/<id>/submit  — Editor submits for review

  Who: Editor (own article only)
  Allowed from:  draft  or  rejected  only
  What it does:
  • Changes status from  draft  →  pending_review 
  • Sets a  submitted_at  timestamp on the article (new column needed)
  • Sends an email to all admins notifying them a new article is awaiting review
  • Returns the updated article
  ──────
  ### 2.  POST /articles/<id>/approve  — Admin approves

  Who: Admin only
  Allowed from:  pending_review  only

  What it does:
  • Changes status →  published 
  • Sets  published_at  and  last_reviewed_at  timestamps (columns already exist on the model)
  • Sets  reviewed_by  to the admin's user ID (column already exists)
  • Sends an email to the editor notifying them their article is live
  • Returns the updated article
  ──────
  ### 3.  POST /articles/<id>/reject  — Admin rejects with feedback

  Who: Admin only
  Allowed from:  pending_review  only

  What it does:

  • Changes status →  rejected 
  • Saves the admin's feedback into  rejection_note  (column already exists)
  • Sets  last_reviewed_at  and  reviewed_by 
  • Sends an email to the editor with the rejection note so they know what to fix
  • Request body:
    { "rejection_note": "Please add more detail to Step 3." }
    
  ──────
  ### 4.  POST /articles/<id>/archive  — Admin archives

  Who: Admin only
  Allowed from:  published  only (no point archiving a draft)
  What it does:
  • Changes status →  archived 
  • Archived articles are hidden from viewers and editors (only admins see them)
  • No email needed — internal admin action
  ──────
  ### 5. New  WorkflowService 
  All four actions above should live in a  WorkflowService  (separate from  ArticleService ) to keep
  concerns clean:

    class WorkflowService:
        submit_for_review(article_id, current_user)
        approve_article(article_id, current_user)
        reject_article(article_id, current_user, rejection_note)
        archive_article(article_id, current_user)
    
  Each method enforces:
  • Role check — who is allowed to call it
  • State check — is the article in a valid state for this transition
  • Transition — update the status
  • Notification — fire the email
  ──────
  ### 6. State transition guard

  A shared helper that prevents invalid transitions:
   From                 | Action  | To               | Error if wrong state
  ----------------------|---------|------------------|------------------------------------------------------
    draft  /  rejected  | submit  |  pending_review  | 400 — "Article must be a draft or rejected to submit"
    pending_review      | approve |  published       | 400 — "Article must be pending review to approve"
    pending_review      | reject  |  rejected        | 400 — "Article must be pending review to reject"
    published           | archive |  archived        | 400 — "Article must be published to archive"
  ──────
  ### 7. Email notifications — wire up  EmailService 

   EmailService  already exists but only has a stub for stale article reminders. Module 6 adds real email
  templates for:

   Trigger                     | Recipient                   | Subject
  -----------------------------|-----------------------------|----------------------------------------------
   Article submitted           | All admins                  | "New article awaiting review:  <title> "
   Article approved            | Editor/author               | "Your article has been published:  <title> "
   Article rejected            | Editor/author               | "Your article needs changes:  <title> "
  ──────
  ### 8. Schema changes needed

   Column                   | Table                    | Why
  --------------------------|--------------------------|----------------------------------------------------
    submitted_at            |  articles                | Track when editor submitted — new migration needed

  │  published_at ,  last_reviewed_at ,  reviewed_by , and  rejection_note  are already on the model — no
  new
  │ columns needed for those.
  ──────
  ### What stays out of Module 6

  • Re-opening archived articles — edge case, leave for later
  • Multi-level review (manager → director → publish) — out of scope for this system
  • In-app notifications (bell icon) — that's a frontend/websocket concern



3a97c5d8-b1e6-4954-843e-d8496cd8fca1