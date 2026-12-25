import type { StackData } from "../dictionary";
import { stack as pt, type StackId, stackLinks } from "../stack.ts";

const texts: Record<StackId, { name: string; short?: string; use: string; goal: string }> = {
  powershell: {
    name: "PowerShell",
    use: "Diagnostics, maintenance and account offboarding in day-to-day operations.",
    goal: "Every recurring ticket becomes a script tested on 5.1 and 7, with a dry run before it changes anything.",
  },
  typescript: {
    name: "TypeScript and Next.js",
    use: "Trampo.app, LançaQi and this site.",
    goal: "Deliver a whole product with the same data contract on screen, in the API and in the database.",
  },
  postgresql: {
    name: "PostgreSQL",
    use: "Database for both products, on Supabase, with RLS, triggers and tests per role.",
    goal: "Keep the critical rule in the database, where no screen can get around it.",
  },
  ci: {
    name: "CI/CD with GitHub Actions",
    use: "Tests, dependency audits and deploys for both products, with actions pinned by SHA.",
    goal: "Release with no stored key and with human approval, as the Trampo.app API already does.",
  },
  linux: {
    name: "Linux",
    use: "VPS servers for independent projects, with Cloudflare at the edge.",
    goal: "Master networking, permissions and services on the system that will host the containers.",
  },
  cloud: {
    name: "Cloud: Google Cloud, Vercel and AWS",
    use: "In production, the API runs on Cloud Run and the portals on Vercel. On AWS, two certifications and labs.",
    goal: "Rebuild on AWS an architecture that runs on Google Cloud today, and compare cost and operations.",
  },
  docker: {
    name: "Docker",
    use: "The Trampo.app API image: two stages, base pinned by digest and an unprivileged user.",
    goal: "Use the same image on my computer, in CI and in the study cluster.",
  },
  terraform: {
    name: "Terraform (IaC)",
    use: "State, modules and a plan reviewed before applying.",
    goal: "Describe in code the network and the EC2 I currently build with the AWS CLI in the labs.",
  },
  kubernetes: {
    name: "Kubernetes",
    use: "Pods, Deployments, Services, probes and resource limits.",
    goal: "Bring the Trampo.app API up on a local cluster and update it without taking the service down.",
  },
  observabilidade: {
    name: "Observability",
    short: "Observability",
    use: "Metrics, logs and traces: what to measure and when to wake someone up.",
    goal: "A dashboard and an alert from the telemetry the Trampo.app API already emits.",
  },
};

export const stackIntro = "What already runs in production and what I am studying in depth on the DevOps track, each with a practical goal.";

export const stack: StackData = {
  levels: { producao: "In production", aprofundando: "Studying" },
  items: pt.map((item) => ({ ...item, ...texts[item.id] })),
  links: stackLinks,
};
