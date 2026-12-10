const StatCard = ({ label, value, icon: Icon, color = 'primary', sub }) => (
  <div className="card flex items-center gap-4">
    {Icon && (
      <div className={`w-12 h-12 rounded-lg flex items-center justify-center bg-${color}-100 text-${color}-600`}>
        <Icon className="w-6 h-6" />
      </div>
    )}
    <div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {sub && <p className="text-xs text-gray-400">{sub}</p>}
    </div>
  </div>
);

export default StatCard;
