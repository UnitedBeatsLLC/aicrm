from pathlib import Path

p = Path(r"src\components\dashboard\DashboardShell.tsx")
s = p.read_text(encoding="utf-8")

old_lazy = "const AutomationShareCard = lazy(() => import('@/components/AutomationShareCard'));"
new_lazy = """const AutomationShareCard = lazy(() => import('@/components/AutomationShareCard'));
const AccountabilityCard = lazy(() => import('@/components/AccountabilityCard'));"""
assert old_lazy in s, "lazy line not found"
s = s.replace(old_lazy, new_lazy, 1)

old_tab = """      {
        id: 'automation-share',
        label: 'Automation Share',
        description:
          'One number: how much of your completed work the campaign scheduler finished versus work you did by hand.',
        component: AutomationShareCard,
      },"""
new_tab = """      {
        id: 'automation-share',
        label: 'Automation Share',
        description:
          'One number: how much of your completed work the campaign scheduler finished versus work you did by hand.',
        component: AutomationShareCard,
      },
      {
        id: 'accountability',
        label: 'Accountability',
        description:
          'Agent accountability and follow-up compliance: who is carrying work, what is overdue, and how timely follow-ups land.',
        component: AccountabilityCard,
      },"""
assert old_tab in s, "automation-share tab not found"
s = s.replace(old_tab, new_tab, 1)

p.write_text(s, encoding="utf-8", newline="\n")
print("dashboard shell patched")
