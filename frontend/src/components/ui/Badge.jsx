import clsx from 'clsx';
import { getStatusColor } from '../../utils/helpers';

const Badge = ({ status, label, className }) => (
  <span className={clsx('badge', getStatusColor(status), className)}>
    {label || status?.replace(/_/g, ' ')}
  </span>
);

export default Badge;
