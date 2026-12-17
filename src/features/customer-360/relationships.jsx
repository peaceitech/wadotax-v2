"use client";

import { useState } from "react";
import {
  ArrowRight,
  Building2,
  Heart,
  ShieldCheck,
  Star,
  UserRound,
} from "lucide-react";
import { PreviewDrawer } from "@/components/shared/preview-drawer";
import {
  Details,
  Entry,
  EntryNote,
  Loaded,
  Notice,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { customerHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { formatDate } from "@/lib/dates";
import {
  loyaltyLabels,
  relationshipLabels,
  membershipLabels,
  scopeLabels,
} from "@/lib/labels";
import { MembershipActions, RelationshipDialog } from "./relationship-dialog";
import { relationships } from "@/services";

function useRelationships(customerId) {
  const { revision } = useStaff();
  return useRequest(
    (signal) => relationships.list({ customerId }, { signal }),
    `${customerId} ${revision}`,
    { keepPrevious: true },
  );
}

// A link shows that records are related. It is not permission to share.
const LinkState = ({ confirmed, label }) => (
  <Badge variant={confirmed ? "success" : "secondary"}>
    {confirmed ? label : "Link only"}
  </Badge>
);

const People = ({ items, manage }) =>
  items.map((item) => <Relative key={item.id} item={item} manage={manage} />);
function Relative({ item, manage }) {
  const { kind, authorized, customer } = item;
  return (
    <Entry
      icon={Heart}
      title={customer.displayName}
      detail={`${relationshipLabels[kind]} · ${customer.reference}`}
      href={customerHref(customer.id)}
      end={<LinkState confirmed={authorized} label="Separate consent" />}
      action={
        manage && (
          <SectionAction
            aria-label={"Unlink " + customer.displayName}
            onClick={() => manage({ kind: "remove", item })}
          >
            Unlink
          </SectionAction>
        )
      }
    />
  );
}

const Companies = ({ items, onOpen, manage }) =>
  items.map((item) => (
    <Entry
      key={item.id}
      icon={Building2}
      tone="green"
      title={item.organization.displayName}
      detail={`${relationshipLabels[item.role]} · ${item.organization.reference} · ${scopeLabels[item.access]}`}
      onSelect={() => onOpen(item)}
      end={<MembershipState item={item} />}
      action={
        manage &&
        item.state !== "revoked" && (
          <MembershipActions item={item} manage={manage} />
        )
      }
    />
  ));

const MembershipState = ({ item }) => (
  <Badge
    variant={
      item.verified
        ? "success"
        : item.state === "pending"
          ? "warning"
          : "secondary"
    }
  >
    {item.state === "verified" && !item.verified
      ? "Expired"
      : membershipLabels[item.state]}
  </Badge>
);
const Members = ({ items, manage }) =>
  items.map((item) => {
    const { id, role, customer } = item;
    return (
      <Entry
        key={id}
        icon={UserRound}
        title={customer.displayName}
        detail={`${relationshipLabels[role]} · ${customer.reference} · ${scopeLabels[item.access]}`}
        href={customerHref(customer.id)}
        end={<MembershipState item={item} />}
        action={
          manage &&
          item.state !== "revoked" && (
            <MembershipActions item={item} manage={manage} />
          )
        }
      />
    );
  });

// Everyone and every company linked to the customer, for the overview.
export function LinkedRecords({ customerId, onMore }) {
  const request = useRelationships(customerId);
  const [company, setCompany] = useState(null);
  return (
    <Section
      title="Linked records"
      action={
        <SectionAction onClick={onMore}>
          View all
          <ArrowRight data-icon="inline-end" />
        </SectionAction>
      }
    >
      <Loaded request={request} label="Loading linked records">
        {({ people, organizations, company: own }) =>
          people.length || organizations.length || own?.members.length ? (
            <ul>
              <People items={people} />
              <Companies items={organizations} onOpen={setCompany} />
              <Members items={own?.members ?? []} />
            </ul>
          ) : (
            <EntryNote>No family or business records linked.</EntryNote>
          )
        }
      </Loaded>
      <CompanyPreview membership={company} onClose={() => setCompany(null)} />
    </Section>
  );
}

// One list of links with its own title and empty message.
function Links({ request, title, empty, pick, children, action }) {
  return (
    <Section title={title} action={request.data && action}>
      <Loaded request={request} label={`Loading ${title.toLowerCase()}`}>
        {(data) => {
          const items = pick(data);
          return items.length ? (
            <ul>{children(items)}</ul>
          ) : (
            <EntryNote>{empty}</EntryNote>
          );
        }}
      </Loaded>
    </Section>
  );
}

export function Relationships({ customer, work }) {
  const request = useRelationships(customer.id);
  const { user, can } = useStaff();
  const [dialog, setDialog] = useState(null);
  const manage = (permission) =>
    user.data && can(permission) && request.status === "success"
      ? setDialog
      : null;
  const family = manage("relationships.manage");
  const companyAccess = manage("memberships.manage");
  const [company, setCompany] = useState(null);
  const { tier, referrals } = customer.loyalty;
  const own = request.data?.company;
  const years = work.filter(
    (item) => item.service === "personal_t1" && item.closedAt,
  ).length;
  return (
    <>
      {dialog && request.data && (
        <RelationshipDialog
          customer={customer}
          links={request.data}
          dialog={dialog}
          onClose={() => setDialog(null)}
        />
      )}
      <Notice icon={ShieldCheck}>
        Each taxpayer has a separate record. A link alone does not allow staff
        to discuss one person’s file with another.
      </Notice>
      {customer.type === "corporation" ? (
        <>
          <Links
            request={request}
            title="People for this company"
            action={
              companyAccess &&
              own && (
                <SectionAction onClick={() => setDialog({ kind: "member" })}>
                  Add member
                </SectionAction>
              )
            }
            empty="Nobody is linked to this company."
            pick={({ company: record }) => record?.members ?? []}
          >
            {(items) => <Members items={items} manage={companyAccess} />}
          </Links>
          {own && (
            <Section title="Organization">
              <Details
                className="border-t pt-1.5"
                items={[
                  ["Organization ID", own.reference],
                  ["Fiscal year end", formatYearEnd(own)],
                ]}
              />
            </Section>
          )}
        </>
      ) : (
        <>
          <Links
            request={request}
            title="Family"
            action={
              family && (
                <SectionAction onClick={() => setDialog({ kind: "family" })}>
                  Link family member
                </SectionAction>
              )
            }
            empty="No family records linked."
            pick={({ people }) => people}
          >
            {(items) => <People items={items} manage={family} />}
          </Links>
          <Links
            request={request}
            title="Companies"
            action={
              companyAccess && (
                <SectionAction onClick={() => setDialog({ kind: "company" })}>
                  Add company
                </SectionAction>
              )
            }
            empty="No companies linked."
            pick={({ organizations }) => organizations}
          >
            {(items) => (
              <Companies
                items={items}
                onOpen={setCompany}
                manage={companyAccess}
              />
            )}
          </Links>
        </>
      )}
      <Section title="Loyalty & referrals">
        <Details
          className="border-t pt-1.5"
          items={[
            ["Level", tier ? loyaltyLabels[tier] : "Standard", Star],
            customer.type === "individual" && ["Completed T1 years", years],
            ["Successful referrals", referrals],
          ]}
        />
      </Section>
      <CompanyPreview membership={company} onClose={() => setCompany(null)} />
    </>
  );
}

const formatYearEnd = ({ fiscalYearEnd }) =>
  fiscalYearEnd
    ? formatDate(`2000-${fiscalYearEnd}`, { month: "long", day: "numeric" })
    : "Not confirmed";

// A quick look at a company. Its tax work is on its own record.
function CompanyPreview({ membership, onClose }) {
  // The last company stays in place while the drawer closes.
  const [shown, setShown] = useState(membership);
  if (membership && membership !== shown) setShown(membership);
  if (!shown) return null;
  const { organization, role, verified } = shown;
  return (
    <PreviewDrawer
      open={Boolean(membership)}
      title="Company details"
      onClose={onClose}
    >
      <div className="grid h-28 place-items-center rounded-2xl bg-soft text-info">
        <Building2 aria-hidden="true" className="size-11" />
      </div>
      <h3 className="mt-4 text-base font-semibold wrap-anywhere">
        {organization.displayName}
      </h3>
      <Details
        className="mt-2 divide-y"
        items={[
          ["Organization ID", organization.reference],
          ["Role", relationshipLabels[role]],
          ["Role checked", verified ? "Verified" : "Not verified"],
          ["Permitted actions", scopeLabels[shown.access]],
          ["Fiscal year end", formatYearEnd(organization)],
        ]}
      />
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {verified
          ? "Corporate files and authorizations belong to the company, not to this person."
          : "This is a link only. Verify the role before discussing company files."}
      </p>
      {organization.customerId && (
        <SectionAction
          href={customerHref(organization.customerId)}
          className="mt-3 -ml-2"
        >
          Open the company’s record
          <ArrowRight data-icon="inline-end" />
        </SectionAction>
      )}
    </PreviewDrawer>
  );
}
