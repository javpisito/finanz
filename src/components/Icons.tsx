// Íconos de la app (lucide), con el tamaño por defecto de la interfaz
import {
  Archive,
  ArchiveRestore,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Ellipsis,
  FileChartColumn,
  House,
  ListOrdered,
  Moon,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  type LucideProps,
} from 'lucide-react'

const sized = (Icon: React.ComponentType<LucideProps>) => (p: LucideProps) => <Icon size={18} aria-hidden="true" {...p} />

export const HomeIcon = sized(House)
export const ListIcon = sized(ListOrdered)
export const BudgetIcon = sized(ChartColumn)
export const GoalIcon = sized(PiggyBank)
export const ReportIcon = sized(FileChartColumn)
export const SettingsIcon = sized(Settings)
export const PlusIcon = sized(Plus)
export const SunIcon = sized(Sun)
export const MoonIcon = sized(Moon)
export const EditIcon = sized(Pencil)
export const TrashIcon = sized(Trash2)
export const ArchiveIcon = sized(Archive)
export const RestoreIcon = sized(ArchiveRestore)
export const ChevronLeftIcon = sized(ChevronLeft)
export const ChevronRightIcon = sized(ChevronRight)
export const SearchIcon = sized(Search)
export const DebtIcon = sized(CreditCard)
export const MoreIcon = sized(Ellipsis)
