"use client";

import Image from "next/image";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  EllipsisVertical,
  Files,
  Info,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { ErrorNotice } from "@/components/shared/error-notice";
import { Field } from "@/components/shared/field";
import { LoadingDemo, SaveButtonDemo } from "./loading-demo";
import { RecordDemo } from "./record-demo";
import { TableDemo } from "./table-demo";

const buttonVariants = [
  ["default", "Primary"],
  ["outline", "Outline"],
  ["secondary", "Secondary"],
  ["ghost", "Ghost"],
  ["destructive", "Delete"],
];

const colours = [
  ["Navy", "#0C1B38", "bg-brand-navy"],
  ["Yellow", "#FFCC00", "bg-brand-yellow"],
  ["Light yellow", "#FFD41D", "bg-brand-yellow-light"],
  ["Gold", "#C4A630", "bg-brand-gold"],
  ["White", "#FFFFFF", "bg-brand-white"],
  ["Light surface", "#F4F6FB", "bg-brand-surface"],
  ["Muted surface", "#E9ECF5", "bg-brand-surface-muted"],
];

const services = [
  { value: "personal_t1", label: "Personal T1" },
  { value: "corporate_t2", label: "Corporate T2" },
  { value: "gst_hst", label: "GST/HST" },
];

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  service: z.string().min(1, "Select a service."),
  notes: z.string().max(200, "Use 200 characters or fewer."),
  confirmed: z.boolean().refine(Boolean, "Confirm the details to continue."),
});

function Section({ title, children }) {
  const id = title.toLowerCase().replace(/\W+/g, "-");
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="text-lg font-medium tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ButtonRow({ label, children }) {
  return (
    <div className="space-y-2.5">
      <h3 className="text-xs font-medium text-muted-foreground">{label}</h3>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function FieldError({ id, error }) {
  if (!error) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {error.message}
    </p>
  );
}

function SampleForm() {
  const [saved, setSaved] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", service: "", notes: "", confirmed: false },
  });
  const describe = (name) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `sample-${name}-error` : undefined,
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit(
        () => setSaved(true),
        () => setSaved(false),
      )}
    >
      <Card>
        <CardHeader>
          <CardTitle>Sample form</CardTitle>
          <CardDescription>
            React Hook Form with Zod. Submit it empty to see the errors.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <div className="grid content-start gap-2">
            <Label htmlFor="sample-name">Customer name</Label>
            <Input
              id="sample-name"
              autoComplete="off"
              placeholder="Fictional name"
              {...register("name")}
              {...describe("name")}
            />
            <FieldError id="sample-name-error" error={errors.name} />
          </div>
          <div className="grid content-start gap-2">
            <Label htmlFor="sample-service">Service</Label>
            <Controller
              name="service"
              control={control}
              render={({ field }) => (
                <Select
                  items={services}
                  value={field.value || null}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger
                    id="sample-service"
                    ref={field.ref}
                    onBlur={field.onBlur}
                    className="w-full"
                    {...describe("service")}
                  >
                    <SelectValue placeholder="Select a service" />
                  </SelectTrigger>
                  <SelectContent>
                    {services.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError id="sample-service-error" error={errors.service} />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="sample-notes">Notes</Label>
            <Textarea
              id="sample-notes"
              placeholder="Optional"
              {...register("notes")}
              {...describe("notes")}
            />
            <FieldError id="sample-notes-error" error={errors.notes} />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <div className="flex items-center gap-3">
              <Controller
                name="confirmed"
                control={control}
                render={({ field }) => (
                  <Checkbox
                    id="sample-confirmed"
                    inputRef={field.ref}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    onBlur={field.onBlur}
                    {...describe("confirmed")}
                  />
                )}
              />
              <Label htmlFor="sample-confirmed">Details confirmed</Label>
            </div>
            <FieldError id="sample-confirmed-error" error={errors.confirmed} />
          </div>
        </CardContent>
        <CardFooter className="justify-between gap-3">
          <p role="status" className="text-sm text-muted-foreground">
            {saved ? "Form is valid. Nothing was saved." : ""}
          </p>
          <Button type="submit">Check form</Button>
        </CardFooter>
      </Card>
    </form>
  );
}

export function Showcase() {
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-medium tracking-tight">
          Component showcase
        </h1>
        <p className="text-muted-foreground">
          Development only. All names and records are fictional.
        </p>
      </header>

      <Section title="Logos">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid place-items-center rounded-xl border bg-background p-6">
            <Image
              src="/brand/wadotax-logo.svg"
              alt="WadoTax Services logo"
              width={148}
              height={140}
              loading="eager"
            />
          </div>
          <div className="grid place-items-center rounded-xl bg-brand-navy p-6">
            <Image
              src="/brand/wadotax-logo-footer.svg"
              alt="WadoTax Services logo for navy backgrounds"
              width={148}
              height={140}
              loading="eager"
            />
          </div>
        </div>
      </Section>

      <Section title="Colours">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {colours.map(([name, hex, swatch]) => (
            <li key={name} className="text-sm">
              <div className={`mb-2 h-16 rounded-lg border ${swatch}`} />
              {name}
              <span className="block text-muted-foreground">{hex}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Typography">
        <div className="space-y-2 rounded-xl border bg-card p-6">
          <p className="text-3xl font-medium tracking-tight">Page heading</p>
          <p className="text-lg font-medium tracking-tight">Section heading</p>
          <p>Body text in Lexend, for longer content and descriptions.</p>
          <p className="text-sm">Compact text for forms and tables.</p>
          <p className="text-sm text-muted-foreground">Supporting text.</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="space-y-6 rounded-xl border bg-card p-5 sm:p-6">
          <ButtonRow label="Variants">
            <Button>
              <Plus data-icon="inline-start" />
              Primary action
            </Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">
              Ghost
              <ArrowRight data-icon="inline-end" />
            </Button>
            <Button variant="destructive">
              <Trash2 data-icon="inline-start" />
              Delete
            </Button>
            <Button variant="link">Link</Button>
          </ButtonRow>
          <ButtonRow label="Disabled">
            {buttonVariants.map(([variant, label]) => (
              <Button key={variant} variant={variant} disabled>
                {label}
              </Button>
            ))}
          </ButtonRow>
          <ButtonRow label="Loading">
            {buttonVariants.map(([variant, label]) => (
              <Button key={variant} variant={variant} loading>
                {label}
              </Button>
            ))}
          </ButtonRow>
          <ButtonRow label="Sizes">
            <Button size="sm">Small</Button>
            <Button>Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon" variant="outline" aria-label="Search">
              <Search />
            </Button>
          </ButtonRow>
          <ButtonRow label="Try it">
            <SaveButtonDemo />
          </ButtonRow>
        </div>
      </Section>

      <Section title="Form controls">
        <SampleForm />
        <Field
          label="Field wrapper"
          hint="Connects a label, hint and error to one control."
          error="This is how an error looks."
          className="mt-6 max-w-sm"
        >
          {(control) => <Input {...control} defaultValue="Sample" />}
        </Field>
        <div className="grid gap-5 rounded-xl border bg-card p-6 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="disabled-input">Disabled input</Label>
            <Input id="disabled-input" disabled defaultValue="Not editable" />
          </div>
          <div className="flex items-center gap-3 sm:self-end sm:pb-2.5">
            <Checkbox id="checked-sample" defaultChecked />
            <Label htmlFor="checked-sample">Checked checkbox</Label>
          </div>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge dot variant="info">
            Intake
          </Badge>
          <Badge dot variant="warning">
            Missing files
          </Badge>
          <Badge dot variant="review">
            Review
          </Badge>
          <Badge dot variant="success">
            Ready
          </Badge>
          <Badge dot variant="destructive">
            Overdue
          </Badge>
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
        </div>
      </Section>

      <Section title="Alerts">
        <div className="grid gap-3">
          <Alert variant="info" role="note">
            <Info />
            <AlertTitle>Information</AlertTitle>
            <AlertDescription>This page uses fictional data.</AlertDescription>
          </Alert>
          <Alert variant="success" role="note">
            <CircleCheck />
            <AlertTitle>Success</AlertTitle>
            <AlertDescription>The sample case was updated.</AlertDescription>
          </Alert>
          <Alert variant="warning" role="note">
            <TriangleAlert />
            <AlertTitle>Warning</AlertTitle>
            <AlertDescription>Two documents are missing.</AlertDescription>
          </Alert>
          <Alert variant="destructive" role="note">
            <CircleAlert />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>The record could not be loaded.</AlertDescription>
          </Alert>
          <ErrorNotice error={{ code: "server_error" }} onRetry={() => {}} />
        </div>
      </Section>

      <Section title="Table">
        <TableDemo />
      </Section>

      <Section title="Tabs">
        <Card>
          <CardContent>
            <Tabs defaultValue="profile" className="gap-5">
              <TabsList variant="underline" aria-label="Case details">
                <TabsTrigger value="profile">
                  <UserRound aria-hidden="true" />
                  Profile
                </TabsTrigger>
                <TabsTrigger value="documents">
                  <Files aria-hidden="true" />
                  Documents
                </TabsTrigger>
                <TabsTrigger value="invoices">
                  <ReceiptText aria-hidden="true" />
                  Invoices
                </TabsTrigger>
              </TabsList>
              <TabsContent value="profile">Profile content.</TabsContent>
              <TabsContent value="documents">Documents content.</TabsContent>
              <TabsContent value="invoices">Invoices content.</TabsContent>
            </Tabs>
          </CardContent>
        </Card>
        <Tabs defaultValue="open">
          <TabsList aria-label="Compact tabs">
            <TabsTrigger value="open">Open</TabsTrigger>
            <TabsTrigger value="closed">Closed</TabsTrigger>
          </TabsList>
          <TabsContent value="open">Compact variant for filters.</TabsContent>
          <TabsContent value="closed">Closed items.</TabsContent>
        </Tabs>
      </Section>

      <Section title="Overlays">
        <div className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>
              Open dialog
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Archive this case?</DialogTitle>
                <DialogDescription>
                  This is a sample. Nothing will change.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>
                  Cancel
                </DialogClose>
                <DialogClose render={<Button />}>Archive</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Sheet>
            <SheetTrigger render={<Button variant="outline" />}>
              Open sheet
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Case details</SheetTitle>
                <SheetDescription>A panel for quick review.</SheetDescription>
              </SheetHeader>
              <div className="px-4">Selam Bekele · Personal T1</div>
              <SheetFooter>
                <SheetClose render={<Button variant="outline" />}>
                  Done
                </SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button size="icon" variant="outline" />}
              aria-label="More actions"
            >
              <EllipsisVertical />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-40">
              <DropdownMenuItem>View</DropdownMenuItem>
              <DropdownMenuItem>Assign</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Trash2 />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" />}>
              Show tooltip
            </TooltipTrigger>
            <TooltipContent>Short supporting hint</TooltipContent>
          </Tooltip>
        </div>
      </Section>

      <Section title="Record pages">
        <RecordDemo />
      </Section>

      <Section title="Loading">
        <LoadingDemo />
      </Section>

      <Section title="Separator">
        <div className="space-y-4 rounded-xl border bg-card p-6 text-sm">
          <p>Content above a separator.</p>
          <Separator />
          <p className="text-muted-foreground">Content below a separator.</p>
        </div>
      </Section>
    </main>
  );
}
