import {describe,it,expect} from 'vitest'
import {modes,availableModes,broadcastMode,clean,defaults,initialProfile,templates,split} from './poll'
describe('학급 투표 설정',()=>{
 it('이전 찬반 방송은 로켓 발사로 연결하고 다른 투표에는 노출하지 않는다',()=>{
  expect(broadcastMode({kind:'찬반 투표',mode:'줄다리기'})).toBe('로켓 발사')
  for(const kind of ['선택 투표','인물 선정','자유 의견'])expect(availableModes(kind)).not.toContain('로켓 발사')
 })
 it('방송 다섯 개만 유지하고 기존 설정을 투표별 추천으로 대체한다',()=>{
  expect(modes).toEqual(['육상','카트','로켓 발사','의견 게시판','클래식'])
  for(const [i,expected] of ['육상','로켓 발사','카트','의견 게시판','육상','카트','카트'].entries()){
   const c=defaults(i,initialProfile)
   expect(c.mode).toBe(expected)
   expect(availableModes(c.kind)).toContain(expected)
   expect(broadcastMode({...c,mode:'지난 방송'})).toBe(expected)
   expect(clean({...c,mode:'지난 방송'}).mode).toBe(expected)
  }
 })
 it('기본 양식은 열 개',()=>expect(templates).toHaveLength(10))
 it('간편 참여에 학급 명단을 넣지 않는다',()=>expect(clean(defaults(2,{...initialProfile,roster:['가','나']})).roster).toEqual([]))
 it('빈 칸을 뺄 때 사진도 맞춘다',()=>{
  const c=clean({...defaults(5,initialProfile),options:['가','','나'],photos:['a','b','c']})
  expect(c.photos).toEqual(['a','c']);expect(c.max).toBe(2)
 })
 it('인물 선정은 전체 공개하지 않는다',()=>{expect(defaults(4,initialProfile).visibility).toBe('결과만 공개')})
 it('명단은 줄과 탭으로 구분한다',()=>expect(split('가\n나\t 다 ')).toEqual(['가','나','다']))
})
