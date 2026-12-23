"use client";

import { AdminInstallButton } from "@/domains/admin/components/admin_install_button";
import { contextualGuideHref } from "@/domains/admin/guide/services/guide_content";
import {
  ADMIN_ROUTE_SECTION,
  getAdminNavigationSections,
  resolveAdminRouteMetadata,
  type AdminNavigationDictionary,
  type AdminRouteSection,
} from "@/domains/admin/services/admin_route_metadata";
import { createAdminTheme } from "@/domains/admin/services/admin_theme";
import type { CurrentUserDto } from "@/domains/auth/types/current_user";
import {
  BarChartOutlined,
  CampaignOutlined,
  CategoryOutlined,
  ChevronLeft,
  ChevronRight,
  DashboardOutlined,
  HelpOutline,
  Inventory2Outlined,
  MenuBookOutlined,
  Menu as MenuIcon,
  PeopleOutlined,
  ReceiptLongOutlined,
  SmartToyOutlined,
  StorefrontOutlined,
} from "@mui/icons-material";
import {
  Avatar,
  Box,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  AppBar as MuiAppBar,
  Drawer as MuiDrawer,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import type { CSSObject, Theme } from "@mui/material/styles";
import { styled, ThemeProvider, useTheme } from "@mui/material/styles";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

const DRAWER_WIDTH = 240;

const getClosedDrawerWidth = (theme: Theme): string =>
  `calc(${theme.spacing(7)} + 1px)`;

const getClosedDrawerWidthUpSm = (theme: Theme): string =>
  `calc(${theme.spacing(8)} + 1px)`;

const openedMixin = (theme: Theme): CSSObject => ({
  width: DRAWER_WIDTH,
  transition: theme.transitions.create("width", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.enteringScreen,
  }),
  overflowX: "hidden",
});

const closedMixin = (theme: Theme): CSSObject => ({
  transition: theme.transitions.create("width", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  overflowX: "hidden",
  width: getClosedDrawerWidth(theme),
  [theme.breakpoints.up("sm")]: {
    width: getClosedDrawerWidthUpSm(theme),
  },
});

const AppBar = styled(MuiAppBar, {
  shouldForwardProp: (prop) => prop !== "open",
})<{ open: boolean }>(({ theme, open }) => ({
  zIndex: theme.zIndex.drawer + 1,
  backgroundColor: theme.palette.background.paper,
  backdropFilter: "none",
  WebkitBackdropFilter: "none",
  transition: theme.transitions.create(["width", "margin"], {
    easing: theme.transitions.easing.sharp,
    duration: open
      ? theme.transitions.duration.enteringScreen
      : theme.transitions.duration.leavingScreen,
  }),
  ...(open
    ? {
        marginLeft: DRAWER_WIDTH,
        width: `calc(100% - ${DRAWER_WIDTH}px)`,
      }
    : {
        marginLeft: getClosedDrawerWidth(theme),
        width: `calc(100% - ${getClosedDrawerWidth(theme)})`,
        [theme.breakpoints.up("sm")]: {
          marginLeft: getClosedDrawerWidthUpSm(theme),
          width: `calc(100% - ${getClosedDrawerWidthUpSm(theme)})`,
        },
      }),
}));

const Drawer = styled(MuiDrawer, {
  shouldForwardProp: (prop) => prop !== "open",
})<{ open: boolean }>(({ theme, open }) => ({
  width: DRAWER_WIDTH,
  flexShrink: 0,
  whiteSpace: "nowrap",
  boxSizing: "border-box",
  ...(open && {
    ...openedMixin(theme),
    "& .MuiDrawer-paper": openedMixin(theme),
  }),
  ...(!open && {
    ...closedMixin(theme),
    "& .MuiDrawer-paper": closedMixin(theme),
  }),
}));

const DrawerHeader = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  padding: theme.spacing(0, 1),
  ...theme.mixins.toolbar,
}));

interface AdminShellProps {
  children: ReactNode;
  dictionary: AdminNavigationDictionary;
  currentUser: CurrentUserDto;
}

interface AdminNavigationItem {
  href: string;
  icon: ReactNode;
  label: string;
  isActive: boolean;
  section?: AdminRouteSection;
}

export function AdminShell({
  children,
  dictionary,
  currentUser,
}: AdminShellProps) {
  const theme = useTheme();
  const adminTheme = useMemo(() => createAdminTheme(theme), [theme]);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const desktopTooltips = useMediaQuery(theme.breakpoints.up("md"));
  const showNavigationTooltips = desktopTooltips && !open;
  const activeRoute = resolveAdminRouteMetadata(pathname, dictionary);
  const navigationIcons: Partial<Record<AdminRouteSection, ReactNode>> = {
    [ADMIN_ROUTE_SECTION.analysis]: <BarChartOutlined />,
    [ADMIN_ROUTE_SECTION.dashboard]: <DashboardOutlined />,
    [ADMIN_ROUTE_SECTION.users]: <PeopleOutlined />,
    [ADMIN_ROUTE_SECTION.categories]: <CategoryOutlined />,
    [ADMIN_ROUTE_SECTION.products]: <Inventory2Outlined />,
    [ADMIN_ROUTE_SECTION.orders]: <ReceiptLongOutlined />,
    [ADMIN_ROUTE_SECTION.agents]: <SmartToyOutlined />,
    [ADMIN_ROUTE_SECTION.social]: <CampaignOutlined />,
    [ADMIN_ROUTE_SECTION.guide]: <MenuBookOutlined />,
  };

  const navigationItems: AdminNavigationItem[] = [
    ...getAdminNavigationSections(dictionary, currentUser).map((item) => ({
      ...item,
      icon: navigationIcons[item.section] ?? <DashboardOutlined />,
      isActive: activeRoute.navigationHref === item.href,
    })),
    {
      href: "/",
      icon: <StorefrontOutlined />,
      label: dictionary.admin.navigation.storefront,
      isActive: false,
    },
  ];

  const displayName = currentUser.profile.firstName ?? currentUser.email;

  return (
    <ThemeProvider theme={adminTheme}>
      <Box
        sx={{
          display: "flex",
          height: "100dvh",
          overflow: "hidden",
          "& .MuiTypography-h1, & .MuiTypography-h2, & .MuiTypography-h3, & .MuiTypography-h4, & .MuiTypography-h5, & .MuiTypography-h6":
            {
              fontFamily: theme.typography.fontFamily,
            },
        }}
      >
        <AppBar
          open={open}
          position="fixed"
          color="inherit"
          elevation={0}
          sx={{ borderBottom: 1, borderColor: "divider" }}
        >
          <Toolbar sx={{ gap: 2 }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="h6" noWrap sx={{ fontWeight: 700 }}>
                {activeRoute.title}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                noWrap
                sx={{ display: { xs: "none", sm: "block" } }}
              >
                {activeRoute.description}
              </Typography>
            </Box>
            <Stack
              direction="row"
              spacing={1.5}
              alignItems="center"
              flexShrink={0}
            >
              <AdminInstallButton copy={dictionary.admin.install} />
              {activeRoute.section !== ADMIN_ROUTE_SECTION.guide && (
                <Tooltip
                  title={
                    desktopTooltips ? dictionary.admin.guide.contextHelp : ""
                  }
                  disableTouchListener
                >
                  <IconButton
                    component={Link}
                    href={contextualGuideHref(pathname)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={dictionary.admin.guide.contextHelp}
                  >
                    <HelpOutline />
                  </IconButton>
                </Tooltip>
              )}
              <IconButton
                component={Link}
                href="/account"
                aria-label={dictionary.auth.navbar.account}
              >
                <Avatar
                  sx={{ bgcolor: "info.main", color: "info.contrastText" }}
                >
                  {displayName.slice(0, 1).toUpperCase()}
                </Avatar>
              </IconButton>
              <Box sx={{ display: { xs: "none", sm: "block" } }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {displayName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {dictionary.admin.layout.welcome}
                </Typography>
              </Box>
            </Stack>
          </Toolbar>
        </AppBar>
        <Drawer variant="permanent" open={open}>
          <DrawerHeader sx={{ justifyContent: open ? "flex-end" : "center" }}>
            <Tooltip
              disableTouchListener
              title={
                !desktopTooltips
                  ? ""
                  : open
                    ? dictionary.admin.layout.collapse
                    : dictionary.admin.layout.expand
              }
            >
              <IconButton
                aria-label={
                  open
                    ? dictionary.admin.layout.collapse
                    : dictionary.admin.layout.menu
                }
                onClick={() => setOpen((currentValue) => !currentValue)}
              >
                {open ? (
                  theme.direction === "rtl" ? (
                    <ChevronRight />
                  ) : (
                    <ChevronLeft />
                  )
                ) : (
                  <MenuIcon />
                )}
              </IconButton>
            </Tooltip>
          </DrawerHeader>
          <Divider />
          <List>
            {navigationItems.map((item) => (
              <ListItem
                key={item.href}
                disablePadding
                sx={{ display: "block" }}
              >
                <Tooltip
                  title={showNavigationTooltips ? item.label : ""}
                  placement="right"
                  arrow
                  enterDelay={150}
                  describeChild
                  disableTouchListener
                  disableHoverListener={!showNavigationTooltips}
                  disableFocusListener={!showNavigationTooltips}
                >
                  <ListItemButton
                    aria-label={item.label}
                    aria-current={item.isActive ? "page" : undefined}
                    component={Link}
                    href={item.href}
                    selected={item.isActive}
                    sx={{
                      minHeight: 48,
                      px: 2.5,
                      justifyContent: open ? "initial" : "center",
                      borderRight: item.isActive
                        ? `2px solid ${theme.palette.info.main}`
                        : "2px solid transparent",
                      backgroundColor: item.isActive
                        ? "action.selected"
                        : "transparent",
                      "&:hover": {
                        backgroundColor: item.isActive
                          ? "action.selected"
                          : "action.hover",
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 0,
                        mr: open ? 3 : "auto",
                        justifyContent: "center",
                        color: item.isActive ? "info.main" : "inherit",
                      }}
                    >
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={item.label}
                      sx={{
                        opacity: open ? 1 : 0,
                        "& .MuiTypography-root": {
                          fontWeight: item.isActive ? 700 : 500,
                          color: item.isActive ? "info.main" : "text.primary",
                        },
                      }}
                    />
                  </ListItemButton>
                </Tooltip>
              </ListItem>
            ))}
          </List>
        </Drawer>
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            minWidth: 0,
            height: "100dvh",
            overflow: "hidden",
            backgroundColor: "background.default",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <DrawerHeader />
          <Box
            sx={{
              flexGrow: 1,
              minHeight: 0,
              overflow: "auto",
              px: { xs: 2, md: 4 },
              py: { xs: 3, md: 4 },
            }}
          >
            {children}
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
