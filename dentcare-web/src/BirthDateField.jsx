import DateInput from './DateInput'
import { today } from './api'
export default function BirthDateField({defaultValue=''}) {return <label className="field" htmlFor="date_of_birth"><span>Ngày sinh</span><DateInput autoFormat id="date_of_birth" name="date_of_birth" max={today()} defaultValue={defaultValue}/></label>}
