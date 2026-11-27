import React from 'react';
import { Badge } from '@/components/ui/Badge';
import {
  LeadStatus,
  OpportunityStage,
  FollowupPriority,
  FollowupStatus,
  ActivityType,
} from '../types/crm.types';

export const LeadStatusBadge: React.FC<{ status: LeadStatus }> = ({ status }) => {
  switch (status) {
    case 'NEW':
      return <Badge variant="primary">New</Badge>;
    case 'CONTACTED':
      return <Badge variant="warning">Contacted</Badge>;
    case 'QUALIFIED':
      return <Badge variant="success">Qualified</Badge>;
    case 'PROPOSAL':
      return <Badge variant="primary">Proposal</Badge>;
    case 'WON':
      return <Badge variant="success">Won</Badge>;
    case 'LOST':
      return <Badge variant="danger">Lost</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const OpportunityStageBadge: React.FC<{ stage: OpportunityStage }> = ({ stage }) => {
  switch (stage) {
    case 'QUALIFICATION':
      return <Badge variant="neutral">Qualification</Badge>;
    case 'PROPOSAL':
      return <Badge variant="primary">Proposal</Badge>;
    case 'NEGOTIATION':
      return <Badge variant="warning">Negotiation</Badge>;
    case 'CLOSED_WON':
      return <Badge variant="success">Closed Won</Badge>;
    case 'CLOSED_LOST':
      return <Badge variant="danger">Closed Lost</Badge>;
    default:
      return <Badge variant="neutral">{stage}</Badge>;
  }
};

export const FollowupPriorityBadge: React.FC<{ priority: FollowupPriority }> = ({ priority }) => {
  switch (priority) {
    case 'LOW':
      return <Badge variant="neutral">Low</Badge>;
    case 'MEDIUM':
      return <Badge variant="primary">Medium</Badge>;
    case 'HIGH':
      return <Badge variant="warning">High</Badge>;
    case 'URGENT':
      return <Badge variant="danger">Urgent</Badge>;
    default:
      return <Badge variant="neutral">{priority}</Badge>;
  }
};

export const FollowupStatusBadge: React.FC<{ status: FollowupStatus }> = ({ status }) => {
  switch (status) {
    case 'PENDING':
      return <Badge variant="warning">Pending</Badge>;
    case 'COMPLETED':
      return <Badge variant="success">Completed</Badge>;
    case 'CANCELLED':
      return <Badge variant="neutral">Cancelled</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const ActivityTypeBadge: React.FC<{ type: ActivityType }> = ({ type }) => {
  const getIcon = () => {
    switch (type) {
      case 'CALL':
        return '📞';
      case 'MEETING':
        return '🤝';
      case 'EMAIL':
        return '✉️';
      case 'WHATSAPP':
        return '💬';
      case 'NOTE':
        return '📝';
      case 'DEMO':
        return '🖥️';
      case 'SITE_VISIT':
        return '🏢';
      default:
        return '📌';
    }
  };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        fontSize: '0.8rem',
        fontWeight: 600,
        backgroundColor: 'var(--bg-hover)',
        padding: '0.2rem 0.6rem',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border-color)',
      }}
    >
      <span>{getIcon()}</span>
      <span>{type}</span>
    </span>
  );
};
