begin;
insert into public.daybook_calendar(day,reason) values
('2027-01-15','Birthday of Sri Guru Gobind Singh Ji'),
('2027-01-25','Non-Teaching'),
('2027-01-26','Republic Day'),
('2027-02-20','Birthday of Sri Guru Ravidas Ji'),
('2027-03-06','Maha Shivratri'),
('2027-03-10','Id Ul Fitr'),
('2027-03-18','Holi Break'),
('2027-03-19','Holi Break'),
('2027-03-20','Holi Break'),
('2027-03-22','Holi'),
('2027-03-23','Holi Break'),
('2027-04-14','Vaisakhi'),
('2027-04-15','Ram Navmi'),
('2027-04-16','Non-Teaching')
on conflict(day) do update set reason=excluded.reason;
commit;
