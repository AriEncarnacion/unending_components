"use client"

import * as React from "react"

import { AspectRatio } from "@/components/ui/aspect-ratio"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger,
} from "@/components/ui/menubar"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import { Section, Subsection } from "./section"

const shifts = [
  { who: "Alex", lane: "Primary", hours: 12 },
  { who: "Mateo", lane: "Secondary", hours: 8 },
  { who: "Priya", lane: "Primary", hours: 4 },
]

const go = (event: React.MouseEvent) => event.preventDefault()

export function NavigationSection() {
  const [page, setPage] = React.useState(2)
  return (
    <Section
      id="navigation"
      title="Navigation and data"
      description="The rest of the stock set: breadcrumbs, menus, pagination, tables and checkboxes, on this system's tokens."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Subsection title="Breadcrumb">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#" onClick={go}>
                  Schedules
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#" onClick={go}>
                  Platform
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Primary rotation</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </Subsection>

        <Subsection title="Menubar">
          <Menubar className="w-fit">
            <MenubarMenu>
              <MenubarTrigger>Shift</MenubarTrigger>
              <MenubarContent>
                <MenubarItem>
                  New override <MenubarShortcut>⌘N</MenubarShortcut>
                </MenubarItem>
                <MenubarItem>Swap with…</MenubarItem>
                <MenubarSeparator />
                <MenubarItem variant="destructive">Delete shift</MenubarItem>
              </MenubarContent>
            </MenubarMenu>
            <MenubarMenu>
              <MenubarTrigger>View</MenubarTrigger>
              <MenubarContent>
                <MenubarItem>Week</MenubarItem>
                <MenubarItem>Month</MenubarItem>
              </MenubarContent>
            </MenubarMenu>
          </Menubar>
        </Subsection>

        <Subsection title="Navigation menu">
          <NavigationMenu>
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuTrigger>Rotations</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-64 gap-1">
                    {["Primary", "Secondary", "Escalation"].map((lane) => (
                      <li key={lane}>
                        <NavigationMenuLink href="#" onClick={go}>
                          {lane}
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuLink href="#" onClick={go}>
                  Reports
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </Subsection>

        <Subsection title="Pagination">
          <Pagination className="justify-start">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious href="#" onClick={(event) => (go(event), setPage((n) => Math.max(1, n - 1)))} />
              </PaginationItem>
              {[1, 2, 3].map((n) => (
                <PaginationItem key={n}>
                  <PaginationLink href="#" isActive={n === page} onClick={(event) => (go(event), setPage(n))}>
                    {n}
                  </PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext href="#" onClick={(event) => (go(event), setPage((n) => Math.min(3, n + 1)))} />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </Subsection>

        <Subsection title="Table">
          <Table>
            <TableCaption>This week&apos;s shifts</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Who</TableHead>
                <TableHead>Lane</TableHead>
                <TableHead className="text-right">Hours</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shifts.map((shift) => (
                <TableRow key={shift.who}>
                  <TableCell className="font-medium">{shift.who}</TableCell>
                  <TableCell>{shift.lane}</TableCell>
                  <TableCell className="text-right tabular-nums">{shift.hours}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Subsection>

        <div className="flex flex-col gap-6">
          <Subsection title="Checkbox">
            <div className="flex flex-col gap-2">
              <Label className="gap-2">
                <Checkbox defaultChecked />
                Notify me before handoffs
              </Label>
              <Label className="gap-2">
                <Checkbox />
                Include weekends
              </Label>
            </div>
          </Subsection>
          <Subsection title="Aspect ratio">
            <div className="w-48">
              <AspectRatio ratio={16 / 9} className="rounded-lg border bg-muted" />
            </div>
          </Subsection>
        </div>
      </div>
    </Section>
  )
}
