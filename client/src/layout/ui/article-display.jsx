import { Separator } from "@/components/ui/separator";

const ArticleDisplay = () => {
  return (
    <div className="flex flex-col p-4 justify-center prose dark:prose-invert max-w-none">
      <div className="header ">
        <h1 className="text-2xl font-bold mb-2">
          Getting Started with the Hospital Management Information System (HMIS)
        </h1>
        <h2 className=" sub-heading ">Overview</h2>
        <p>
          Welcome to the Hospital Management Information System (HMIS). This
          platform is designed to help healthcare facilities manage patient
          information, appointments, clinical records, billing, reporting, and
          administrative processes from a single centralized system. Whether you
          are a receptionist, clinician, nurse, pharmacist, laboratory
          technician, or administrator, HMIS provides the tools you need to
          perform your daily tasks efficiently and securely. This guide will
          help you access the system, navigate the interface, and understand the
          basic workflows required to get started.
        </p>
      </div>
      <Separator className="article-separator" />
      <h2 className="sub-heading">System Requirements</h2>
      <p>Before using HMIS, ensure that you have:</p>
      <ul className="list-disc pl-6 space-y-1 my-2">
        <li>A computer, tablet, or mobile device with internet access.</li>
        <li>
          A supported web browser such as Google Chrome, Microsoft Edge, Mozilla
          Firefox, or Safari.
        </li>
        <li>Valid login credentials provided by your system administrator.</li>
        <li>Appropriate permissions for your assigned role.</li>
      </ul>
      <p>
        For the best experience, use the latest version of your preferred
        browser.
      </p>

      <Separator className="article-separator" />

      <h2 className="sub-heading">Accessing the System</h2>
      <p>To access the HMIS:</p>
      <ol className="list-decimal pl-6 space-y-1 my-2">
        <li>Open your web browser.</li>
        <li>Enter the HMIS URL provided by your organization.</li>
        <li>Press Enter to load the login page.</li>
      </ol>
    </div>
  );
};

export default ArticleDisplay;
