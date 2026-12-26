import { awsFailover, awsLabs as ptLabs, certifications as pt } from "../certifications.ts";
import type { Shape } from "../dictionary";
import type { Certification } from "../schema";

const [practitioner, cloud, ...declared] = pt;

export const certifications: readonly Certification[] = [
  {
    ...practitioner,
    badge: { ...practitioner.badge, alt: "AWS Certified AI Practitioner badge" },
    summary: "How language models work inside, where they fail and how to measure whether an answer is any good.",
    studied: [
      "Foundation model (LLM) architecture: tokens, embeddings, context window and inference parameters.",
      "RAG, fine-tuning or prompting: when each one is the answer, and what each choice costs.",
      "Prompt engineering and evaluation: the metric comes before the test, not after.",
      "Generative AI security and governance: hallucination, bias, data leaks and prompt injection.",
      "AWS services for AI: Amazon Bedrock and SageMaker.",
    ],
    applied: {
      title: "Where theory met practice",
      text: "In Trampo.app, outside AWS. The AI only extracts facts, the job posting goes through a barrier against prompt injection, and a new prompt only goes in after running 83 evaluation cases. That is how I rejected a prompt that looked ready.",
    },
  },
  {
    ...cloud,
    badge: { ...cloud.badge, alt: "AWS Certified Cloud Practitioner badge" },
    summary: "How to design, protect and pay for an architecture in the cloud.",
    studied: [
      "Architecture: regions, availability zones, elasticity and fault tolerance.",
      "Shared responsibility: what AWS protects and what is still up to me.",
      "Identity: IAM with least privilege, roles and MFA.",
      "Networking: VPC, public and private subnets, Internet Gateway and Security Groups.",
      "FinOps: pricing models, budgets and what stays on the bill with the machine stopped.",
    ],
    applied: {
      title: "Where theory met practice",
      text: "In the lab, on FIAP’s DevOps track. I do not run AWS in production yet: today, my production cloud is Google Cloud and Vercel.",
    },
  },
  ...declared,
];

export const aws = {
  intro: "The theory each exam asked for, and where it has already met practice.",
  studied: "What the exam covered",
  failover: {
    title: "One VPC across two zones",
    note: "Study simulation of what the exam calls fault tolerance. It is not a production environment.",
    zones: ["Zone A", "Zone B"],
    drop: "Take down {zone}",
    restore: "Restore both",
    traffic: "{share} of the traffic",
    off: "down",
    parts: {
      internet: "Internet",
      vpc: "VPC",
      gateway: "Internet Gateway",
      publicNet: "Public subnet",
      privateNet: "Private subnet",
      database: "Database",
      standby: "Standby database",
    },
    steady: "Both zones share the traffic. Take one down and watch what the other does.",
    events: [
      "{down} went down.",
      "Health checks fail, and the load balancer stops sending traffic there.",
      "The standby database takes over in {up}, at the same address.",
      "Auto Scaling replaces the machines in {up}.",
      "Service up, on a single zone.",
    ],
    noticeDown: "aws, simulation: {zone} is down",
    noticeUp: "aws, simulation: service up",
  } satisfies Shape<typeof awsFailover> as Shape<typeof awsFailover>,
  labsNote: "Exercises from FIAP’s DevOps track, in a study account.",
  labs: [
    {
      title: "Least-privilege identity",
      items: [
        "MFA on the root user and an identity for the person in the Console, separate from the one the CLI uses.",
        "A dedicated policy for the CLI, LabEC2CliPolicy, with only what the exercise requires.",
      ],
    },
    {
      title: "EC2 networking and life cycle",
      items: [
        "VPC, subnets per zone, Internet Gateway and the 1:1 NAT that links the public IP to the private one.",
        "stopped or terminated: the disk stays on the bill in one case and disappears in the other.",
      ],
    },
    {
      title: "Automation with AWS CLI v2",
      items: [
        "Named profiles in PowerShell, and sts get-caller-identity before any command.",
        "JMESPath filters with --query, a Security Group restricted by CIDR and SSH troubleshooting behind CGNAT.",
      ],
    },
  ] satisfies Shape<typeof ptLabs>,
};
