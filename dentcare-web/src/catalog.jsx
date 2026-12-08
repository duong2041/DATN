import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, ArrowRight, CalendarDays, Smile, Clock, UserRound, Search, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useData } from './auth'
import { money } from './api'
import { groupServices } from './service-groups'
import { getCategoryGuide } from './data/service-categories'
import { Title, State } from './components'
import './service-catalog.css'

export function ServiceCard({ item }) {
  return (
    <article className="card service-card">
      <div className="card-top">
        <span className="round-icon"><Smile /></span>
        <span className="tag">{item.specialization?.name || 'Nha khoa'}</span>
      </div>
      <h3><Link to={'/dich-vu/' + item.id}>{item.name}</Link></h3>
      <p className="clamp">{item.description || 'Tìm hiểu dịch vụ và trao đổi với bác sĩ để lựa chọn phương án phù hợp.'}</p>
      <div className="card-bottom">
        <strong>{money(item.price)}</strong>
        <Link className="circle-link" to={'/dich-vu/' + item.id} aria-label={'Chi tiết ' + item.name}><ArrowUpRight size={20} /></Link>
      </div>
    </article>
  )
}

function CategoryMedia({ guide, categoryName }) {
  const [src, setSrc] = useState(guide.image)
  return (
    <figure className="sc-media">
      <div className="sc-media-frame">
        <img
          src={src}
          alt={guide.imageAlt || categoryName}
          loading="lazy"
          onError={() => {
            if (src !== '/images/facilities/treatment/phong-kham.png') {
              setSrc('/images/facilities/treatment/phong-kham.png')
            }
          }}
        />
      </div>
      <figcaption>
        <span>{guide.imageCaption}</span>
        <span className="tag"><Sparkles size={13} aria-hidden="true" /> Minh họa chuyên khoa</span>
      </figcaption>
    </figure>
  )
}

function CategorySection({ group, index }) {
  const guide = getCategoryGuide(group)
  const orderLabel = String(index + 1).padStart(2, '0')
  return (
    <section className="sc-category-block" aria-labelledby={'cat-heading-' + group.id}>
      <div className="sc-intro">
        <div className="sc-intro-header">
          <span className="eyebrow">{guide.eyebrow}</span>
          <h2 id={'cat-heading-' + group.id}>{group.name}</h2>
          <p className="sc-lead">{guide.lead}</p>
        </div>

        <div className="sc-guide-grid">
          {guide.sections.map(section => (
            <div className="sc-guide-section" key={section.heading}>
              <h3>{section.heading}</h3>
              <ul className="sc-guide-list">
                {section.items.map(item => (
                  <li key={item.label}>
                    <strong>{item.label}:</strong> {item.detail}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <CategoryMedia guide={guide} categoryName={group.name} />

      <div className="sc-price-card">
        <div className="sc-price-bar">
          <div className="sc-price-title">
            <span className="sc-price-index">{orderLabel} /</span>
            <h3>Bảng giá {group.name}</h3>
          </div>
          <span className="sc-price-count">{group.services.length} dịch vụ</span>
        </div>

        <div className="sc-table-wrap">
          <table className="sc-price-table">
            <thead>
              <tr>
                <th>Dịch vụ</th>
                <th>Mô tả</th>
                <th>Thời gian</th>
                <th>Đơn giá (VNĐ)</th>
                <th className="is-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {group.services.map(service => (
                <tr key={service.id}>
                  <td>
                    <Link className="sc-service-name" to={'/dich-vu/' + service.id}>
                      {service.name}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </td>
                  <td>
                    <div className="sc-service-desc">
                      {service.description || 'Thăm khám và thực hiện theo chỉ định bác sĩ tại DentCare.'}
                    </div>
                  </td>
                  <td>
                    <span className="sc-service-duration">
                      <Clock size={14} aria-hidden="true" />
                      {service.duration_minutes ? `${service.duration_minutes} phút` : 'Theo lịch hẹn'}
                    </span>
                  </td>
                  <td className="sc-service-price">{money(service.price)}</td>
                  <td className="is-right">
                    <div className="sc-row-actions">
                      <Link className="button small" to={'/dat-lich?service=' + service.id}>
                        Đặt lịch
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

export function Catalog({ doctors = false }) {
  const { id } = useParams()
  const query = useData(doctors ? '/doctor-profiles' : '/services')
  const items = query.data?.data || []
  const item = items.find(x => String(x.id) === id)
  const title = doctors ? 'Đội ngũ bác sĩ' : 'Dịch vụ nha khoa'
  const [params, setParams] = useSearchParams()
  const search = params.get('q') || ''
  const setSearch = value => {
    const next = new URLSearchParams(params)
    if (value) next.set('q', value)
    else next.delete('q')
    setParams(next, { replace: true })
  }
  const normalize = value =>
    String(value || '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[đĐ]/g, 'd')
      .toLocaleLowerCase('vi')
      .trim()

  const specializationId = doctors ? '' : params.get('specialization') || ''
  const categoryQuery = useData(doctors ? null : '/specializations')
  const specializations = groupServices(items, categoryQuery.data?.data)
  const selectedGroup = specializations.find(group => group.id === specializationId)
  const setSpecializationId = value => {
    const next = new URLSearchParams(params)
    if (value) next.set('specialization', value)
    else next.delete('specialization')
    setParams(next)
  }

  const filteredItems = (doctors || !specializationId ? items : selectedGroup?.services || []).filter(service =>
    normalize(service.name || service.full_name).includes(normalize(search))
  )

  const visibleGroups = specializations
    .filter(group => !specializationId || group.id === specializationId)
    .map(group => ({
      ...group,
      services: group.services.filter(service => normalize(service.name).includes(normalize(search))),
    }))
    .filter(group => group.services.length > 0)

  if (id) {
    return (
      <>
        <Link className="back" to={doctors ? '/bac-si' : '/dich-vu'}>← {title}</Link>
        <State query={query} empty={!item}>
          {item && (
            <section className="detail-layout">
              <div className="card detail-main">
                <span className="round-icon large">{doctors ? <UserRound size={40} /> : <Smile size={40} />}</span>
                <Title title={doctors ? item.full_name : item.name} />
                <span className="tag">
                  {(doctors ? item.staffProfile?.specialization?.name : item.specialization?.name) || 'Nha khoa'}
                </span>
                <h2>{doctors ? 'Thông tin bác sĩ' : 'Về dịch vụ'}</h2>
                <p className="preline">
                  {(doctors ? item.staffProfile?.bio : item.description) ||
                    'Thông tin chi tiết đang được phòng khám cập nhật. Bạn có thể đặt lịch để được tư vấn trực tiếp.'}
                </p>
                {doctors && (
                  <dl>
                    <dt>Trình độ</dt>
                    <dd>{item.staffProfile?.qualification || 'Đang cập nhật'}</dd>
                    <dt>Kinh nghiệm</dt>
                    <dd>
                      {item.staffProfile?.experience_years != null
                        ? item.staffProfile.experience_years + ' năm'
                        : 'Đang cập nhật'}
                    </dd>
                  </dl>
                )}
              </div>
              <aside className="card booking-aside">
                <CalendarDays />
                <h2>Hẹn gặp bạn tại DentCare</h2>
                {!doctors && (
                  <>
                    <p>Giá dịch vụ tham khảo</p>
                    <strong className="price">{money(item.price)}</strong>
                    {item.duration_minutes && (
                      <p><Clock size={16} /> Khoảng {item.duration_minutes} phút</p>
                    )}
                  </>
                )}
                <p>Chọn thời gian còn trống. Phòng khám sẽ tiếp nhận và xác nhận yêu cầu của bạn.</p>
                <Link className="button" to={'/dat-lich?' + (doctors ? 'doctor=' : 'service=') + item.id}>
                  Đặt lịch khám <ArrowRight size={18} />
                </Link>
              </aside>
            </section>
          )}
        </State>
      </>
    )
  }

  return (
    <>
      <Title title={title}>
        {doctors
          ? 'Tìm hiểu bác sĩ và chọn người đồng hành cùng sức khỏe răng miệng của bạn.'
          : 'Tìm hiểu thông tin chuyên khoa, hình ảnh minh họa và bảng giá chi tiết từng dịch vụ tại DentCare.'}
      </Title>

      <div className="catalog-toolbar">
        <Search size={21} aria-hidden="true" />
        <label htmlFor="catalog-search">{doctors ? 'Tìm bác sĩ' : 'Tìm dịch vụ'}</label>
        <input
          id="catalog-search"
          placeholder={doctors ? 'Nhập tên bác sĩ…' : 'Nhập tên dịch vụ…'}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        {search && (
          <button type="button" className="catalog-clear text-button" onClick={() => setSearch('')}>
            Xóa tìm kiếm
          </button>
        )}
      </div>

      {!doctors && !query.loading && !query.error && (
        <div className="service-categories" role="group" aria-label="Lọc dịch vụ theo chuyên khoa">
          <button
            type="button"
            className="service-category"
            aria-pressed={specializationId === ''}
            onClick={() => setSpecializationId('')}
          >
            Tất cả
          </button>
          {specializations.map(specialization => (
            <button
              type="button"
              className="service-category"
              key={specialization.id}
              aria-pressed={specializationId === String(specialization.id)}
              onClick={() => setSpecializationId(String(specialization.id))}
            >
              {specialization.name}
            </button>
          ))}
        </div>
      )}

      {!doctors && !query.loading && !query.error && (
        <p className="service-result-count muted" role="status" aria-live="polite">
          {visibleGroups.length} danh mục · {filteredItems.length} dịch vụ
        </p>
      )}

      <State
        query={query}
        empty={doctors ? !filteredItems.length : !visibleGroups.length}
        emptyMessage={doctors ? undefined : 'Không có dịch vụ phù hợp với bộ lọc hiện tại.'}
      >
        {doctors ? (
          <div className="grid three section compact">
            {filteredItems.map(doc => (
              <article className="card doctor-card" key={doc.id}>
                <div className="doctor-avatar"><UserRound size={60} /></div>
                <span className="eyebrow">BÁC SĨ NHA KHOA</span>
                <h3><Link to={'/bac-si/' + doc.id}>{doc.full_name}</Link></h3>
                <p>{doc.staffProfile?.specialization?.name || 'Nha khoa'}</p>
                <Link className="inline-link" to={'/bac-si/' + doc.id}>
                  Xem thông tin <ArrowRight size={17} />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="sc-sections">
            {visibleGroups.map((group, index) => (
              <CategorySection key={group.id} group={group} index={index} />
            ))}
          </div>
        )}
      </State>

      <p className="muted">Thông tin được cập nhật từ phòng khám DentCare.</p>
    </>
  )
}
