"use client";


import {
  MobileNavigationLink,
  MobileNavigationSection,
} from "@/components/MobileNavigationDrawer";

type NavItem = {
  href: string;
  label: string;
  exact?: boolean;
};

const sections: Array<{ label: string; links: NavItem[] }> = [
  {
    label: "Desk",
    links: [
      { href: "/admin", label: "Home", exact: true },
      { href: "/admin/book-requests", label: "Borrow Requests" },
      { href: "/admin/renewal-requests", label: "Renewal Requests" },
      { href: "/admin/account-requests", label: "Account Requests" },
    ],
  },
  {
    label: "Collection",
    links: [
      { href: "/admin/books", label: "All Books" },
      { href: "/admin/learning-resources", label: "Learning Resources" },
      { href: "/admin/course-reading-lists", label: "Course Reading Lists" },
      { href: "/admin/title-requests", label: "Missing Title Requests" },
      { href: "/admin/resource-reports", label: "Resource Reports" },
    ],
  },
  {
    label: "Workspace",
    links: [
      { href: "/admin/users", label: "All Users" },
      { href: "/admin/automation", label: "Automation" },
    ],
  },
];

const AdminNavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
  <div>
    {sections.map((section) => (
      <MobileNavigationSection key={section.label} label={section.label} dense>
        <ul>
          {section.links.map((link) => (
            <li key={link.href}>
              <MobileNavigationLink {...link} onNavigate={onNavigate} dense />
            </li>
          ))}
        </ul>
      </MobileNavigationSection>
    ))}
  </div>
);

export default AdminNavLinks;
